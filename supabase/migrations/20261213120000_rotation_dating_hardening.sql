-- 로테이션 소개팅(rotation_dating) 원자성·상태 전이·좌석 채번 강화 마이그레이션
-- 1) process_dating_application_atomic: approve/reject 시 이미 confirmed/checked_in 덮어쓰기 차단, confirm 시 MAX 좌석번호+1 채번(중복 방지)
-- 2) save_dating_rotations_atomic: 삭제·삽입 단일 트랜잭션 원자화

BEGIN;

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
  v_max_seat_num INTEGER;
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
    IF v_app.status NOT IN ('pending', 'waitlist') THEN
      RETURN jsonb_build_object('success', false, 'error', 'INVALID_STATE_TRANSITION');
    END IF;
    UPDATE core.dating_applications
    SET status = 'approved', approved_at = now()
    WHERE id = p_application_id;
    UPDATE core.dating_customers SET verify_status = 'verified' WHERE id = v_customer.id;
    RETURN jsonb_build_object('success', true, 'status', 'approved');

  ELSIF p_action = 'confirm' THEN
    IF v_app.status IN ('confirmed', 'checked_in') THEN
      RETURN jsonb_build_object('success', true, 'status', v_app.status, 'seat_code', v_app.seat_code, 'idempotent', true);
    END IF;
    IF v_app.status NOT IN ('approved', 'waitlist') THEN
      RETURN jsonb_build_object('success', false, 'error', 'MUST_BE_APPROVED_FIRST');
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

    SELECT COALESCE(MAX(NULLIF(regexp_replace(a.seat_code, '[^0-9]', '', 'g'), '')::INTEGER), 0)
    INTO v_max_seat_num
    FROM core.dating_applications a
    JOIN core.dating_customers c ON c.id = a.customer_id
    WHERE a.event_id = v_event.id
      AND c.gender = v_customer.gender
      AND a.seat_code IS NOT NULL;

    v_seat_code := v_customer.gender || '-' || LPAD((v_max_seat_num + 1)::TEXT, 2, '0');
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
    IF v_app.status IN ('confirmed', 'checked_in') THEN
      RETURN jsonb_build_object('success', false, 'error', 'CANNOT_REJECT_CONFIRMED');
    END IF;
    UPDATE core.dating_applications SET status = 'rejected' WHERE id = p_application_id;
    UPDATE core.dating_customers SET verify_status = 'rejected' WHERE id = v_customer.id;
    RETURN jsonb_build_object('success', true, 'status', 'rejected');

  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_ACTION');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION core.save_dating_rotations_atomic(
  p_organization_id UUID,
  p_event_id UUID,
  p_slots JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_item JSONB;
BEGIN
  IF NOT (core.is_org_member(p_organization_id) OR core.is_org_admin(p_organization_id)) THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN');
  END IF;

  SELECT * INTO v_event
  FROM core.dating_events
  WHERE id = p_event_id AND organization_id = p_organization_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'EVENT_NOT_FOUND');
  END IF;

  DELETE FROM core.dating_rotations
  WHERE event_id = p_event_id AND organization_id = p_organization_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_slots, '[]'::jsonb))
  LOOP
    INSERT INTO core.dating_rotations (
      organization_id, event_id, round_no, table_no, male_app_id, female_app_id, is_bye
    )
    VALUES (
      p_organization_id,
      p_event_id,
      (v_item->>'round_no')::INTEGER,
      NULLIF(v_item->>'table_no', '')::INTEGER,
      NULLIF(v_item->>'male_app_id', '')::UUID,
      NULLIF(v_item->>'female_app_id', '')::UUID,
      COALESCE((v_item->>'is_bye')::BOOLEAN, false)
    );
  END LOOP;

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION core.save_dating_rotations_atomic(UUID, UUID, JSONB) TO authenticated;

COMMIT;
