-- Remote version: 20270102012210
-- Phase B: Cancel application and return earliest same-gender waitlist candidate

CREATE OR REPLACE FUNCTION core.cancel_dating_application_atomic(
  p_organization_id UUID,
  p_application_id UUID,
  p_refund_status TEXT DEFAULT 'pending',
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_refund TEXT;
  v_candidate JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  v_refund := COALESCE(p_refund_status, 'pending');
  IF v_refund NOT IN ('none', 'pending', 'refunded', 'forfeited') THEN
    RAISE EXCEPTION 'Invalid refund_status' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_app FROM core.dating_applications
  WHERE id = p_application_id AND organization_id = p_organization_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found' USING ERRCODE = '22023';
  END IF;
  IF v_app.status = 'cancelled' THEN
    RETURN jsonb_build_object('success', true, 'idempotent', true, 'waitlist_candidate', NULL);
  END IF;
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  UPDATE core.dating_applications
  SET status = 'cancelled',
      cancel_reason = NULLIF(TRIM(COALESCE(p_reason, '')), ''),
      cancelled_at = now(),
      refund_status = v_refund,
      updated_at = now()
  WHERE id = p_application_id AND organization_id = p_organization_id;

  SELECT jsonb_build_object(
    'id', a.id,
    'customer_name', c.name,
    'gender', c.gender,
    'created_at', a.created_at
  ) INTO v_candidate
  FROM core.dating_applications a
  JOIN core.dating_customers c ON c.id = a.customer_id
  WHERE a.organization_id = p_organization_id
    AND a.event_id = v_app.event_id
    AND a.status = 'waitlist'
    AND c.gender = v_customer.gender
    AND c.is_blacklisted = false
  ORDER BY a.created_at ASC
  LIMIT 1;

  RETURN jsonb_build_object(
    'success', true,
    'application_id', p_application_id,
    'refund_status', v_refund,
    'waitlist_candidate', v_candidate
  );
END; $fn$;

REVOKE ALL ON FUNCTION core.cancel_dating_application_atomic(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.cancel_dating_application_atomic(UUID, UUID, TEXT, TEXT) TO authenticated;
