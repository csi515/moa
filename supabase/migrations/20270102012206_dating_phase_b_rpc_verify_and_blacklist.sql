-- Remote version: 20270102012206
-- Phase B: Verification note and no-show/blacklist atomic RPCs

CREATE OR REPLACE FUNCTION core.set_dating_customer_verification(
  p_organization_id UUID,
  p_customer_id UUID,
  p_verify_status TEXT,
  p_verify_note TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_verify_status NOT IN ('pending', 'verified', 'rejected') THEN
    RAISE EXCEPTION 'Invalid verify_status' USING ERRCODE = '22023';
  END IF;
  UPDATE core.dating_customers
  SET verify_status = p_verify_status,
      verify_note = NULLIF(TRIM(COALESCE(p_verify_note, '')), ''),
      updated_at = now()
  WHERE id = p_customer_id AND organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found' USING ERRCODE = '22023';
  END IF;
  RETURN jsonb_build_object('success', true, 'verify_status', p_verify_status);
END; $fn$;

REVOKE ALL ON FUNCTION core.set_dating_customer_verification(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.set_dating_customer_verification(UUID, UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION core.mark_dating_noshow_and_blacklist(
  p_organization_id UUID,
  p_customer_id UUID,
  p_action TEXT,
  p_reason TEXT DEFAULT NULL,
  p_threshold INTEGER DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_customer core.dating_customers%ROWTYPE;
  v_org_threshold INTEGER;
  v_effective_threshold INTEGER;
  v_next_noshow INTEGER;
  v_next_blocked BOOLEAN;
  v_reason TEXT;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_customer FROM core.dating_customers
  WHERE id = p_customer_id AND organization_id = p_organization_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found' USING ERRCODE = '22023';
  END IF;
  SELECT LEAST(10, GREATEST(1, COALESCE((settings->>'dating_noshow_threshold')::INTEGER, 2)))
  INTO v_org_threshold FROM core.organizations WHERE id = p_organization_id;
  v_effective_threshold := LEAST(10, GREATEST(1, COALESCE(p_threshold, v_org_threshold, 2)));
  v_reason := NULLIF(TRIM(COALESCE(p_reason, '')), '');

  IF p_action = 'noshow' THEN
    v_next_noshow := v_customer.noshow_count + 1;
    v_next_blocked := v_customer.is_blacklisted OR (v_next_noshow >= v_effective_threshold);
    UPDATE core.dating_customers
    SET noshow_count = v_next_noshow,
        is_blacklisted = v_next_blocked,
        blacklist_reason = CASE
          WHEN v_next_blocked AND NOT v_customer.is_blacklisted
            THEN COALESCE(v_reason, '노쇼 ' || v_next_noshow || '회 누적 자동 차단')
          ELSE blacklist_reason
        END,
        updated_at = now()
    WHERE id = p_customer_id AND organization_id = p_organization_id;
  ELSIF p_action = 'blacklist' THEN
    v_next_noshow := v_customer.noshow_count;
    v_next_blocked := true;
    UPDATE core.dating_customers
    SET is_blacklisted = true,
        blacklist_reason = COALESCE(v_reason, '운영자 수동 차단'),
        updated_at = now()
    WHERE id = p_customer_id AND organization_id = p_organization_id;
  ELSIF p_action = 'unblacklist' THEN
    v_next_noshow := v_customer.noshow_count;
    v_next_blocked := false;
    UPDATE core.dating_customers
    SET is_blacklisted = false,
        blacklist_reason = NULL,
        updated_at = now()
    WHERE id = p_customer_id AND organization_id = p_organization_id;
  ELSE
    RAISE EXCEPTION 'Invalid action' USING ERRCODE = '22023';
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'noshow_count', v_next_noshow,
    'is_blacklisted', v_next_blocked,
    'threshold', v_effective_threshold
  );
END; $fn$;

REVOKE ALL ON FUNCTION core.mark_dating_noshow_and_blacklist(UUID, UUID, TEXT, TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.mark_dating_noshow_and_blacklist(UUID, UUID, TEXT, TEXT, INTEGER) TO authenticated;
