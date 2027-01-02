-- Remote version: 20270102012224
-- Phase B: Block blacklisted customers on approve/confirm and surface already_checked_in flag

CREATE OR REPLACE FUNCTION core.process_dating_application_atomic(p_application_id uuid, p_action text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'core', 'pg_temp', 'public'
AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_confirmed_count INTEGER;
  v_max_seat_num INTEGER;
  v_max_quota INTEGER;
  v_seat_code TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN');
  END IF;

  SELECT * INTO v_app FROM core.dating_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'APPLICATION_NOT_FOUND'); END IF;
  IF NOT core.is_org_staff_actor(v_app.organization_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN');
  END IF;
  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id FOR UPDATE;
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  IF p_action = 'approve' THEN
    IF v_customer.is_blacklisted THEN RETURN jsonb_build_object('success', false, 'error', 'CUSTOMER_BLACKLISTED'); END IF;
    IF v_app.status NOT IN ('pending', 'waitlist') THEN RETURN jsonb_build_object('success', false, 'error', 'INVALID_STATE_TRANSITION'); END IF;
    UPDATE core.dating_applications SET status = 'approved', approved_at = now(), updated_at = now() WHERE id = p_application_id;
    UPDATE core.dating_customers SET verify_status = 'verified', updated_at = now() WHERE id = v_customer.id;
    RETURN jsonb_build_object('success', true, 'status', 'approved');
  ELSIF p_action = 'confirm' THEN
    IF v_customer.is_blacklisted THEN RETURN jsonb_build_object('success', false, 'error', 'CUSTOMER_BLACKLISTED'); END IF;
    IF v_app.status IN ('confirmed', 'checked_in') THEN RETURN jsonb_build_object('success', true, 'status', v_app.status, 'seat_code', v_app.seat_code, 'idempotent', true); END IF;
    IF v_app.status NOT IN ('approved', 'waitlist') THEN RETURN jsonb_build_object('success', false, 'error', 'MUST_BE_APPROVED_FIRST'); END IF;
    v_max_quota := CASE WHEN v_customer.gender = 'M' THEN v_event.max_male ELSE v_event.max_female END;
    SELECT COUNT(*) INTO v_confirmed_count FROM core.dating_applications a JOIN core.dating_customers c ON c.id = a.customer_id
    WHERE a.event_id = v_event.id AND c.gender = v_customer.gender AND a.status IN ('confirmed', 'checked_in');
    IF v_confirmed_count >= v_max_quota THEN
      UPDATE core.dating_applications SET status = 'waitlist', updated_at = now() WHERE id = p_application_id;
      RETURN jsonb_build_object('success', true, 'status', 'waitlist', 'reason', 'GENDER_QUOTA_FULL');
    END IF;
    SELECT COALESCE(MAX(NULLIF(regexp_replace(a.seat_code, '[^0-9]', '', 'g'), '')::INTEGER), 0) INTO v_max_seat_num
    FROM core.dating_applications a JOIN core.dating_customers c ON c.id = a.customer_id
    WHERE a.event_id = v_event.id AND c.gender = v_customer.gender AND a.seat_code IS NOT NULL;
    v_seat_code := v_customer.gender || '-' || LPAD((v_max_seat_num + 1)::TEXT, 2, '0');
    UPDATE core.dating_applications SET status = 'confirmed', seat_code = v_seat_code, confirmed_at = now(), updated_at = now() WHERE id = p_application_id;
    RETURN jsonb_build_object('success', true, 'status', 'confirmed', 'seat_code', v_seat_code);
  ELSIF p_action = 'check_in' THEN
    IF v_app.status = 'checked_in' THEN
      RETURN jsonb_build_object('success', true, 'status', 'checked_in', 'seat_code', v_app.seat_code, 'already_checked_in', true);
    END IF;
    IF v_app.status <> 'confirmed' THEN RETURN jsonb_build_object('success', false, 'error', 'MUST_BE_CONFIRMED_FIRST'); END IF;
    UPDATE core.dating_applications SET status = 'checked_in', checked_in_at = now(), updated_at = now() WHERE id = p_application_id;
    RETURN jsonb_build_object('success', true, 'status', 'checked_in', 'seat_code', v_app.seat_code, 'already_checked_in', false);
  ELSIF p_action = 'reject' THEN
    IF v_app.status IN ('confirmed', 'checked_in') THEN RETURN jsonb_build_object('success', false, 'error', 'CANNOT_REJECT_CONFIRMED'); END IF;
    UPDATE core.dating_applications SET status = 'rejected', updated_at = now() WHERE id = p_application_id;
    UPDATE core.dating_customers SET verify_status = 'rejected', updated_at = now() WHERE id = v_customer.id;
    RETURN jsonb_build_object('success', true, 'status', 'rejected');
  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_ACTION');
  END IF;
END; $fn$;
