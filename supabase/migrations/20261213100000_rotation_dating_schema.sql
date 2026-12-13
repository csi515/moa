-- moa-lint:strict
-- 로테이션 소개팅(rotation_dating) 확장 스키마, RLS 및 원자적 RPC
-- Core/Capability 공용 스키마를 수정하지 않고 core.dating_* 확장 테이블로 조합

BEGIN;

-- 1. 제휴 대관 장소 (P&L 정산 연동용)
CREATE TABLE IF NOT EXISTS core.dating_venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  region TEXT,
  address TEXT,
  capacity INTEGER NOT NULL DEFAULT 20 CHECK (capacity > 0),
  rental_fee NUMERIC NOT NULL DEFAULT 0 CHECK (rental_fee >= 0),
  snack_cost_per_person NUMERIC NOT NULL DEFAULT 0 CHECK (snack_cost_per_person >= 0),
  contact_info TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dating_venues_org
  ON core.dating_venues (organization_id);

DROP TRIGGER IF EXISTS set_updated_at ON core.dating_venues;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON core.dating_venues
  FOR EACH ROW EXECUTE FUNCTION core.set_updated_at();

-- 2. 소개팅 참가자 프로필 (민감 연락처는 dating_customer_contacts로 분리)
CREATE TABLE IF NOT EXISTS core.dating_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('M', 'F')),
  birth_year INTEGER NOT NULL CHECK (birth_year BETWEEN 1950 AND 2010),
  phone TEXT NOT NULL,
  job_title TEXT,
  company_name TEXT,
  blocked_keywords TEXT[] NOT NULL DEFAULT '{}',
  verify_doc_url TEXT,
  verify_status TEXT NOT NULL DEFAULT 'pending' CHECK (verify_status IN ('pending', 'verified', 'rejected')),
  noshow_count INTEGER NOT NULL DEFAULT 0 CHECK (noshow_count >= 0),
  is_blacklisted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dating_customers_org_phone
  ON core.dating_customers (organization_id, phone);

CREATE INDEX IF NOT EXISTS idx_dating_customers_org
  ON core.dating_customers (organization_id);

DROP TRIGGER IF EXISTS set_updated_at ON core.dating_customers;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON core.dating_customers
  FOR EACH ROW EXECUTE FUNCTION core.set_updated_at();

-- 3. 매칭 공개용 연락처 (Time-Gated Reveal 보호용 분리 테이블)
CREATE TABLE IF NOT EXISTS core.dating_customer_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES core.dating_customers(id) ON DELETE CASCADE,
  contact_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dating_customer_contacts_customer
  ON core.dating_customer_contacts (customer_id);

DROP TRIGGER IF EXISTS set_updated_at ON core.dating_customer_contacts;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON core.dating_customer_contacts
  FOR EACH ROW EXECUTE FUNCTION core.set_updated_at();

-- 4. 로테이션 소개팅 회차
CREATE TABLE IF NOT EXISTS core.dating_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  venue_id UUID REFERENCES core.dating_venues(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  theme TEXT,
  event_date TIMESTAMPTZ NOT NULL,
  max_male INTEGER NOT NULL DEFAULT 10 CHECK (max_male > 0),
  max_female INTEGER NOT NULL DEFAULT 10 CHECK (max_female > 0),
  price NUMERIC NOT NULL DEFAULT 0 CHECK (price >= 0),
  bank_info TEXT,
  status TEXT NOT NULL DEFAULT 'recruiting' CHECK (status IN ('recruiting', 'ongoing', 'voting', 'finished', 'cancelled')),
  current_round INTEGER NOT NULL DEFAULT 0 CHECK (current_round >= 0),
  round_ends_at TIMESTAMPTZ,
  reveal_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dating_events_org_date
  ON core.dating_events (organization_id, event_date DESC);

DROP TRIGGER IF EXISTS set_updated_at ON core.dating_events;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON core.dating_events
  FOR EACH ROW EXECUTE FUNCTION core.set_updated_at();

-- 5. 참가 신청 및 좌석 확정 (선신청-후승인-입금확정 상태 머신)
CREATE TABLE IF NOT EXISTS core.dating_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES core.dating_events(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES core.dating_customers(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'waitlist', 'confirmed', 'checked_in', 'rejected', 'cancelled')),
  seat_code TEXT,
  voucher_id UUID,
  access_token TEXT NOT NULL DEFAULT encode(gen_random_bytes(24), 'hex'),
  approved_at TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  checked_in_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dating_applications_event_customer
  ON core.dating_applications (event_id, customer_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dating_applications_token
  ON core.dating_applications (access_token);

CREATE INDEX IF NOT EXISTS idx_dating_applications_org_event_status
  ON core.dating_applications (organization_id, event_id, status);

DROP TRIGGER IF EXISTS set_updated_at ON core.dating_applications;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON core.dating_applications
  FOR EACH ROW EXECUTE FUNCTION core.set_updated_at();

-- 6. 라운드별 로테이션 테이블 배정표
CREATE TABLE IF NOT EXISTS core.dating_rotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES core.dating_events(id) ON DELETE CASCADE,
  round_no INTEGER NOT NULL CHECK (round_no > 0),
  table_no INTEGER CHECK (table_no IS NULL OR table_no > 0),
  male_app_id UUID REFERENCES core.dating_applications(id) ON DELETE CASCADE,
  female_app_id UUID REFERENCES core.dating_applications(id) ON DELETE CASCADE,
  is_bye BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dating_rotations_event_round
  ON core.dating_rotations (event_id, round_no);

-- 7. 참가자 개인 메모 (철저히 본인만 조회/수정)
CREATE TABLE IF NOT EXISTS core.dating_memos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES core.dating_events(id) ON DELETE CASCADE,
  author_app_id UUID NOT NULL REFERENCES core.dating_applications(id) ON DELETE CASCADE,
  target_app_id UUID NOT NULL REFERENCES core.dating_applications(id) ON DELETE CASCADE,
  rating INTEGER CHECK (rating IS NULL OR rating BETWEEN 1 AND 5),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dating_memos_author_target
  ON core.dating_memos (event_id, author_app_id, target_app_id);

DROP TRIGGER IF EXISTS set_updated_at ON core.dating_memos;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON core.dating_memos
  FOR EACH ROW EXECUTE FUNCTION core.set_updated_at();

-- 8. 1~3지망 호감도 투표 및 상호 매칭
CREATE TABLE IF NOT EXISTS core.dating_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES core.dating_events(id) ON DELETE CASCADE,
  voter_app_id UUID NOT NULL REFERENCES core.dating_applications(id) ON DELETE CASCADE,
  target_app_id UUID NOT NULL REFERENCES core.dating_applications(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL CHECK (rank BETWEEN 1 AND 3),
  message TEXT,
  is_matched BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dating_votes_voter_rank
  ON core.dating_votes (event_id, voter_app_id, rank);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dating_votes_voter_target
  ON core.dating_votes (event_id, voter_app_id, target_app_id);

-- RLS 활성화 (ERP 백오피스 멤버 격리; 외부 PWA는 아래 SECURITY DEFINER RPC 전용)
ALTER TABLE core.dating_venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.dating_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.dating_customer_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.dating_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.dating_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.dating_rotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.dating_memos ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.dating_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY dating_venues_erp_all ON core.dating_venues FOR ALL TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

CREATE POLICY dating_customers_erp_all ON core.dating_customers FOR ALL TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

CREATE POLICY dating_customer_contacts_erp_all ON core.dating_customer_contacts FOR ALL TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

CREATE POLICY dating_events_erp_all ON core.dating_events FOR ALL TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

CREATE POLICY dating_applications_erp_all ON core.dating_applications FOR ALL TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

CREATE POLICY dating_rotations_erp_all ON core.dating_rotations FOR ALL TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

-- dating_memos는 작성자 본인(auth_user_id 일치) 또는 별도 PWA RPC만 접근 허용
CREATE POLICY dating_memos_owner_only ON core.dating_memos FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM core.dating_applications a
      JOIN core.dating_customers c ON c.id = a.customer_id
      WHERE a.id = author_app_id AND c.auth_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM core.dating_applications a
      JOIN core.dating_customers c ON c.id = a.customer_id
      WHERE a.id = author_app_id AND c.auth_user_id = auth.uid()
    )
  );

CREATE POLICY dating_votes_erp_select ON core.dating_votes FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

-- ============================================================
-- 원자적 ERP RPC: 성비 독립 정원 제어 및 상태 전이
-- ============================================================
CREATE OR REPLACE FUNCTION core.process_dating_application_atomic(
  p_application_id UUID,
  p_action TEXT -- 'approve' | 'confirm' | 'reject' | 'check_in'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_confirmed_count INTEGER;
  v_max_quota INTEGER;
  v_seat_code TEXT;
BEGIN
  SELECT * INTO v_app FROM core.dating_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'APPLICATION_NOT_FOUND');
  END IF;

  IF NOT (core.is_org_member(v_app.organization_id) OR core.is_org_admin(v_app.organization_id)) THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN');
  END IF;

  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id FOR UPDATE;
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  IF p_action = 'approve' THEN
    UPDATE core.dating_applications
    SET status = 'approved', approved_at = now()
    WHERE id = p_application_id;
    UPDATE core.dating_customers SET verify_status = 'verified' WHERE id = v_customer.id;
    RETURN jsonb_build_object('success', true, 'status', 'approved');

  ELSIF p_action = 'confirm' THEN
    IF v_app.status IN ('confirmed', 'checked_in') THEN
      RETURN jsonb_build_object('success', true, 'status', v_app.status, 'seat_code', v_app.seat_code, 'idempotent', true);
    END IF;

    v_max_quota := CASE WHEN v_customer.gender = 'M' THEN v_event.max_male ELSE v_event.max_female END;

    SELECT COUNT(*) INTO v_confirmed_count
    FROM core.dating_applications a
    JOIN core.dating_customers c ON c.id = a.customer_id
    WHERE a.event_id = v_event.id
      AND c.gender = v_customer.gender
      AND a.status IN ('confirmed', 'checked_in');

    IF v_confirmed_count >= v_max_quota THEN
      UPDATE core.dating_applications SET status = 'waitlist' WHERE id = p_application_id;
      RETURN jsonb_build_object('success', true, 'status', 'waitlist', 'reason', 'GENDER_QUOTA_FULL');
    END IF;

    v_seat_code := v_customer.gender || '-' || LPAD((v_confirmed_count + 1)::TEXT, 2, '0');
    UPDATE core.dating_applications
    SET status = 'confirmed', seat_code = v_seat_code, confirmed_at = now()
    WHERE id = p_application_id;

    RETURN jsonb_build_object('success', true, 'status', 'confirmed', 'seat_code', v_seat_code);

  ELSIF p_action = 'check_in' THEN
    IF v_app.status NOT IN ('confirmed', 'checked_in') THEN
      RETURN jsonb_build_object('success', false, 'error', 'MUST_BE_CONFIRMED_FIRST');
    END IF;
    UPDATE core.dating_applications
    SET status = 'checked_in', checked_in_at = COALESCE(checked_in_at, now())
    WHERE id = p_application_id;
    RETURN jsonb_build_object('success', true, 'status', 'checked_in', 'seat_code', v_app.seat_code);

  ELSIF p_action = 'reject' THEN
    UPDATE core.dating_applications SET status = 'rejected' WHERE id = p_application_id;
    UPDATE core.dating_customers SET verify_status = 'rejected' WHERE id = v_customer.id;
    RETURN jsonb_build_object('success', true, 'status', 'rejected');

  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_ACTION');
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION core.process_dating_application_atomic(UUID, TEXT) TO authenticated;

-- ============================================================
-- 외부 고객 PWA 전용 RPC (access_token 기반 + reveal_at 강제)
-- ============================================================
CREATE OR REPLACE FUNCTION core.get_dating_match_results(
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
  v_is_revealed BOOLEAN;
  v_matches JSONB;
BEGIN
  SELECT * INTO v_app FROM core.dating_applications WHERE access_token = p_access_token;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;

  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id;
  v_is_revealed := (now() >= v_event.reveal_at);

  IF NOT v_is_revealed THEN
    RETURN jsonb_build_object(
      'success', true,
      'revealed', false,
      'reveal_at', v_event.reveal_at,
      'matches', '[]'::jsonb
    );
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'target_app_id', a.id,
    'seat_code', a.seat_code,
    'name', c.name,
    'job_title', c.job_title,
    'contact_id', cc.contact_id,
    'message', v.message
  )), '[]'::jsonb)
  INTO v_matches
  FROM core.dating_votes v
  JOIN core.dating_applications a ON a.id = v.target_app_id
  JOIN core.dating_customers c ON c.id = a.customer_id
  LEFT JOIN core.dating_customer_contacts cc ON cc.customer_id = c.id
  WHERE v.event_id = v_event.id
    AND v.voter_app_id = v_app.id
    AND v.is_matched = true;

  RETURN jsonb_build_object(
    'success', true,
    'revealed', true,
    'reveal_at', v_event.reveal_at,
    'matches', v_matches
  );
END;
$$;

GRANT EXECUTE ON FUNCTION core.get_dating_match_results(TEXT) TO anon, authenticated;

-- Realtime 활성화 (현장 라운드·타이머 동기화)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE core.dating_events;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

COMMIT;
