-- Remote version: 20270102022245
-- Phase C: Initial confirm_dating_application_with_finance RPC (superseded by quota-order hardening in 20270102022303)

CREATE OR REPLACE FUNCTION core.confirm_dating_application_with_finance(
  p_organization_id UUID,
  p_application_id UUID,
  p_pass_id UUID DEFAULT NULL,
  p_discount_amount NUMERIC DEFAULT 0,
  p_record_ledger BOOLEAN DEFAULT false,
  p_payment_method TEXT DEFAULT 'transfer',
  p_fee_paid_manual BOOLEAN DEFAULT true
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_pass core.passes%ROWTYPE;
  v_confirmed_count INTEGER;
  v_max_seat_num INTEGER;
  v_max_quota INTEGER;
  v_seat_code TEXT;
  v_discount NUMERIC;
  v_net_amount NUMERIC;
  v_income_id UUID;
  v_method core.payment_method;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_app FROM core.dating_applications
  WHERE id = p_application_id AND organization_id = p_organization_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'APPLICATION_NOT_FOUND'); END IF;
  SELECT * INTO v_event FROM core.dating_events
  WHERE id = v_app.event_id AND organization_id = p_organization_id FOR UPDATE;
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;
  IF v_customer.is_blacklisted THEN
    RETURN jsonb_build_object('success', false, 'error', 'CUSTOMER_BLACKLISTED');
  END IF;

  IF v_app.status IN ('approved', 'waitlist') THEN
    v_max_quota := CASE WHEN v_customer.gender = 'M' THEN v_event.max_male ELSE v_event.max_female END;
    SELECT COUNT(*) INTO v_confirmed_count FROM core.dating_applications a
    JOIN core.dating_customers c ON c.id = a.customer_id
    WHERE a.event_id = v_event.id AND c.gender = v_customer.gender AND a.status IN ('confirmed', 'checked_in');
    IF v_confirmed_count >= v_max_quota THEN
      UPDATE core.dating_applications SET status = 'waitlist', updated_at = now() WHERE id = p_application_id;
      RETURN jsonb_build_object('success', true, 'status', 'waitlist', 'reason', 'GENDER_QUOTA_FULL');
    END IF;
  END IF;

  v_discount := GREATEST(0, COALESCE(p_discount_amount, 0));
  IF p_pass_id IS NOT NULL THEN
    IF v_app.voucher_deducted_at IS NOT NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'VOUCHER_ALREADY_DEDUCTED');
    END IF;
    SELECT * INTO v_pass FROM core.passes
    WHERE id = p_pass_id AND tenant_id = p_organization_id AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND OR NOT v_pass.is_active OR v_pass.remaining_count <= 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'VOUCHER_UNAVAILABLE');
    END IF;
    UPDATE core.passes
    SET remaining_count = remaining_count - 1,
        status = CASE WHEN remaining_count - 1 <= 0 THEN 'exhausted' ELSE status END,
        updated_at = now()
    WHERE id = p_pass_id;
    UPDATE core.dating_applications
    SET voucher_id = p_pass_id, voucher_deducted_at = now(), discount_amount = v_discount, updated_at = now()
    WHERE id = p_application_id;
  END IF;

  IF v_app.status IN ('approved', 'waitlist') THEN
    SELECT COALESCE(MAX(NULLIF(regexp_replace(a.seat_code, '[^0-9]', '', 'g'), '')::INTEGER), 0) INTO v_max_seat_num
    FROM core.dating_applications a JOIN core.dating_customers c ON c.id = a.customer_id
    WHERE a.event_id = v_event.id AND c.gender = v_customer.gender AND a.seat_code IS NOT NULL;
    v_seat_code := v_customer.gender || '-' || LPAD((v_max_seat_num + 1)::TEXT, 2, '0');
    UPDATE core.dating_applications
    SET status = 'confirmed', seat_code = v_seat_code, confirmed_at = now(), fee_paid_manual = COALESCE(p_fee_paid_manual, true), updated_at = now()
    WHERE id = p_application_id;
  ELSE
    v_seat_code := v_app.seat_code;
    UPDATE core.dating_applications
    SET fee_paid_manual = (fee_paid_manual OR COALESCE(p_fee_paid_manual, false)), updated_at = now()
    WHERE id = p_application_id;
  END IF;

  v_income_id := v_app.ledger_income_id;
  IF COALESCE(p_record_ledger, false) AND v_income_id IS NULL THEN
    v_net_amount := GREATEST(0, COALESCE(v_event.price, 0) - GREATEST(v_discount, COALESCE(v_app.discount_amount, 0)));
    v_method := CASE
      WHEN p_payment_method IN ('cash','card','transfer','online','other','local_currency','onsite_card')
        THEN p_payment_method::core.payment_method
      ELSE 'transfer'::core.payment_method
    END;
    INSERT INTO core.income_entries (
      organization_id, income_date, category, amount, payment_method, description, payer,
      source_type, source_id, metadata
    ) VALUES (
      p_organization_id, CURRENT_DATE, '로테이션 파티 참가비', v_net_amount, v_method,
      v_event.title || ' 참가비 (' || v_customer.name || ')', v_customer.name,
      'dating_event', p_application_id,
      jsonb_build_object('event_id', v_event.id, 'application_id', p_application_id, 'ref_key', v_event.id::text || ':' || p_application_id::text, 'discount_amount', v_discount)
    ) RETURNING id INTO v_income_id;
    UPDATE core.dating_applications SET ledger_income_id = v_income_id, updated_at = now() WHERE id = p_application_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'status', COALESCE((SELECT status FROM core.dating_applications WHERE id = p_application_id), v_app.status),
    'seat_code', v_seat_code,
    'ledger_income_id', v_income_id,
    'voucher_deducted', p_pass_id IS NOT NULL
  );
END; $fn$;

REVOKE ALL ON FUNCTION core.confirm_dating_application_with_finance(UUID, UUID, UUID, NUMERIC, BOOLEAN, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.confirm_dating_application_with_finance(UUID, UUID, UUID, NUMERIC, BOOLEAN, TEXT, BOOLEAN) TO authenticated;
