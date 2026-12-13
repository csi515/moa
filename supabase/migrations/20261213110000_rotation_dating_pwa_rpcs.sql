-- 로테이션 소개팅(rotation_dating) 외부 고객 PWA(www.브랜드도메인.com) 전용 RPC 계약
-- 별도 리포지토리에서 anon/authenticated 키로 호출하되 access_token 및 RLS 격리 보장

BEGIN;

-- 1) 공개 회차 목록 및 남녀 잔여석 조회
CREATE OR REPLACE FUNCTION core.get_public_dating_events(
  p_organization_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_events JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', e.id,
    'title', e.title,
    'theme', e.theme,
    'event_date', e.event_date,
    'max_male', e.max_male,
    'max_female', e.max_female,
    'male_confirmed', (
      SELECT COUNT(*) FROM core.dating_applications a
      JOIN core.dating_customers c ON c.id = a.customer_id
      WHERE a.event_id = e.id AND c.gender = 'M' AND a.status IN ('confirmed', 'checked_in')
    ),
    'female_confirmed', (
      SELECT COUNT(*) FROM core.dating_applications a
      JOIN core.dating_customers c ON c.id = a.customer_id
      WHERE a.event_id = e.id AND c.gender = 'F' AND a.status IN ('confirmed', 'checked_in')
    ),
    'price', e.price,
    'status', e.status,
    'reveal_at', e.reveal_at,
    'venue_name', v.name,
    'venue_region', v.region
  ) ORDER BY e.event_date ASC), '[]'::jsonb)
  INTO v_events
  FROM core.dating_events e
  LEFT JOIN core.dating_venues v ON v.id = e.venue_id
  WHERE e.organization_id = p_organization_id
    AND e.status IN ('recruiting', 'ongoing', 'voting');

  RETURN jsonb_build_object('success', true, 'events', v_events);
END;
$$;

GRANT EXECUTE ON FUNCTION core.get_public_dating_events(UUID) TO anon, authenticated;

-- 2) 참가 신청 및 증빙 서류 제출 (access_token 반환)
CREATE OR REPLACE FUNCTION core.submit_dating_application(
  p_organization_id UUID,
  p_event_id UUID,
  p_name TEXT,
  p_gender TEXT,
  p_birth_year INTEGER,
  p_phone TEXT,
  p_contact_id TEXT,
  p_job_title TEXT DEFAULT NULL,
  p_company_name TEXT DEFAULT NULL,
  p_verify_doc_url TEXT DEFAULT NULL,
  p_blocked_keywords TEXT[] DEFAULT '{}'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_customer_id UUID;
  v_is_blacklisted BOOLEAN;
  v_app_id UUID;
  v_access_token TEXT;
  v_status TEXT;
BEGIN
  SELECT * INTO v_event
  FROM core.dating_events
  WHERE id = p_event_id AND organization_id = p_organization_id;
  IF NOT FOUND OR v_event.status != 'recruiting' THEN
    RETURN jsonb_build_object('success', false, 'error', 'EVENT_NOT_RECRUITING');
  END IF;

  INSERT INTO core.dating_customers (
    organization_id, name, gender, birth_year, phone,
    job_title, company_name, verify_doc_url, blocked_keywords
  )
  VALUES (
    p_organization_id, p_name, p_gender, p_birth_year, p_phone,
    p_job_title, p_company_name, p_verify_doc_url, COALESCE(p_blocked_keywords, '{}')
  )
  ON CONFLICT (organization_id, phone) DO UPDATE
  SET name = EXCLUDED.name,
      job_title = COALESCE(EXCLUDED.job_title, core.dating_customers.job_title),
      company_name = COALESCE(EXCLUDED.company_name, core.dating_customers.company_name),
      verify_doc_url = COALESCE(EXCLUDED.verify_doc_url, core.dating_customers.verify_doc_url),
      blocked_keywords = EXCLUDED.blocked_keywords
  RETURNING id, is_blacklisted INTO v_customer_id, v_is_blacklisted;

  IF v_is_blacklisted THEN
    RETURN jsonb_build_object('success', false, 'error', 'BLACKLISTED_CUSTOMER');
  END IF;

  INSERT INTO core.dating_customer_contacts (organization_id, customer_id, contact_id)
  VALUES (p_organization_id, v_customer_id, p_contact_id)
  ON CONFLICT (customer_id) DO UPDATE SET contact_id = EXCLUDED.contact_id;

  INSERT INTO core.dating_applications (organization_id, event_id, customer_id, status)
  VALUES (p_organization_id, p_event_id, v_customer_id, 'pending')
  ON CONFLICT (event_id, customer_id) DO UPDATE SET updated_at = now()
  RETURNING id, access_token, status INTO v_app_id, v_access_token, v_status;

  RETURN jsonb_build_object(
    'success', true,
    'application_id', v_app_id,
    'access_token', v_access_token,
    'status', v_status
  );
END;
$$;

GRANT EXECUTE ON FUNCTION core.submit_dating_application(UUID, UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[]) TO anon, authenticated;

-- 3) 참가자 마이페이지 / 현장 로테이션 보드 조회 (승인 시 계좌, 확정 시 주소·좌석, 진행 중 현재 테이블·메모)
CREATE OR REPLACE FUNCTION core.get_dating_participant_board(
  p_access_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_venue core.dating_venues%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_current_assignment JSONB;
  v_memos JSONB;
BEGIN
  SELECT * INTO v_app FROM core.dating_applications WHERE access_token = p_access_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;

  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id;
  SELECT * INTO v_venue FROM core.dating_venues WHERE id = v_event.venue_id;
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  SELECT jsonb_build_object(
    'round_no', r.round_no,
    'table_no', r.table_no,
    'is_bye', r.is_bye,
    'partner_app_id', CASE WHEN v_customer.gender = 'M' THEN r.female_app_id ELSE r.male_app_id END,
    'partner_seat_code', pa.seat_code
  )
  INTO v_current_assignment
  FROM core.dating_rotations r
  LEFT JOIN core.dating_applications pa
    ON pa.id = CASE WHEN v_customer.gender = 'M' THEN r.female_app_id ELSE r.male_app_id END
  WHERE r.event_id = v_event.id
    AND r.round_no = v_event.current_round
    AND (r.male_app_id = v_app.id OR r.female_app_id = v_app.id)
  LIMIT 1;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'target_app_id', m.target_app_id,
    'rating', m.rating,
    'note', m.note,
    'updated_at', m.updated_at
  )), '[]'::jsonb)
  INTO v_memos
  FROM core.dating_memos m
  WHERE m.event_id = v_event.id AND m.author_app_id = v_app.id;

  RETURN jsonb_build_object(
    'success', true,
    'application', jsonb_build_object(
      'id', v_app.id,
      'status', v_app.status,
      'seat_code', CASE WHEN v_app.status IN ('confirmed', 'checked_in') THEN v_app.seat_code ELSE NULL END,
      'gender', v_customer.gender
    ),
    'event', jsonb_build_object(
      'id', v_event.id,
      'title', v_event.title,
      'event_date', v_event.event_date,
      'status', v_event.status,
      'current_round', v_event.current_round,
      'round_ends_at', v_event.round_ends_at,
      'reveal_at', v_event.reveal_at,
      'price', v_event.price,
      'bank_info', CASE WHEN v_app.status IN ('approved', 'confirmed', 'checked_in') THEN v_event.bank_info ELSE NULL END,
      'venue_name', v_venue.name,
      'venue_address', CASE WHEN v_app.status IN ('confirmed', 'checked_in') THEN v_venue.address ELSE v_venue.region END
    ),
    'current_assignment', v_current_assignment,
    'memos', v_memos
  );
END;
$$;

GRANT EXECUTE ON FUNCTION core.get_dating_participant_board(TEXT) TO anon, authenticated;

-- 4) 참가자 개인 메모 저장 (본인 전용)
CREATE OR REPLACE FUNCTION core.upsert_dating_memo(
  p_access_token TEXT,
  p_target_app_id UUID,
  p_rating INTEGER DEFAULT NULL,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_app core.dating_applications%ROWTYPE;
BEGIN
  SELECT * INTO v_app FROM core.dating_applications WHERE access_token = p_access_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;

  INSERT INTO core.dating_memos (organization_id, event_id, author_app_id, target_app_id, rating, note)
  VALUES (v_app.organization_id, v_app.event_id, v_app.id, p_target_app_id, p_rating, p_note)
  ON CONFLICT (event_id, author_app_id, target_app_id) DO UPDATE
  SET rating = EXCLUDED.rating,
      note = EXCLUDED.note,
      updated_at = now();

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION core.upsert_dating_memo(TEXT, UUID, INTEGER, TEXT) TO anon, authenticated;

-- 5) 1~3지망 호감도 투표 제출 및 쌍방 매칭 자동 판정
CREATE OR REPLACE FUNCTION core.submit_dating_votes(
  p_access_token TEXT,
  p_votes JSONB -- [{ "target_app_id": "...", "rank": 1, "message": "..." }]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_item JSONB;
  v_target_id UUID;
  v_rank INTEGER;
  v_msg TEXT;
BEGIN
  SELECT * INTO v_app FROM core.dating_applications WHERE access_token = p_access_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;

  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id;
  IF v_event.status NOT IN ('voting', 'ongoing') THEN
    RETURN jsonb_build_object('success', false, 'error', 'VOTING_CLOSED');
  END IF;

  DELETE FROM core.dating_votes WHERE event_id = v_event.id AND voter_app_id = v_app.id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_votes, '[]'::jsonb))
  LOOP
    v_target_id := (v_item->>'target_app_id')::UUID;
    v_rank := (v_item->>'rank')::INTEGER;
    v_msg := v_item->>'message';

    INSERT INTO core.dating_votes (organization_id, event_id, voter_app_id, target_app_id, rank, message)
    VALUES (v_app.organization_id, v_event.id, v_app.id, v_target_id, v_rank, v_msg)
    ON CONFLICT (event_id, voter_app_id, target_app_id) DO NOTHING;
  END LOOP;

  -- 쌍방 선택 시 양쪽 모두 is_matched = true 갱신
  UPDATE core.dating_votes v1
  SET is_matched = EXISTS (
    SELECT 1 FROM core.dating_votes v2
    WHERE v2.event_id = v_event.id
      AND v2.voter_app_id = v1.target_app_id
      AND v2.target_app_id = v1.voter_app_id
  )
  WHERE v1.event_id = v_event.id;

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION core.submit_dating_votes(TEXT, JSONB) TO anon, authenticated;

COMMIT;
