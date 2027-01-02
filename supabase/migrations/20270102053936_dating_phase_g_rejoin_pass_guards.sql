-- Remote version: 20270102053936
-- Phase G (P2): Enforce confirmed status and unmatched-only guards in core.issue_dating_rejoin_pass
-- Note: core.passes.customer_id FKs to core.customers(id), so dating_customers links via issue_idempotency_key ('dating_rejoin:' || app_id).

CREATE OR REPLACE FUNCTION core.issue_dating_rejoin_pass(
  p_organization_id uuid,
  p_application_id uuid,
  p_pass_name text DEFAULT '로테이션 파티 재참가 할인권',
  p_validity_days integer DEFAULT 90
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_idem_key TEXT;
  v_existing_id UUID;
  v_pass_id UUID;
  v_days INTEGER;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_app
  FROM core.dating_applications
  WHERE id = p_application_id AND organization_id = p_organization_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found' USING ERRCODE = '22023';
  END IF;

  IF v_app.status NOT IN ('confirmed', 'checked_in') THEN
    RETURN jsonb_build_object('success', false, 'error', 'NOT_CONFIRMED');
  END IF;

  IF EXISTS (
    SELECT 1 FROM core.dating_votes v
    WHERE v.event_id = v_app.event_id
      AND v.voter_app_id = v_app.id
      AND v.is_matched = true
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'ALREADY_MATCHED');
  END IF;

  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  v_idem_key := 'dating_rejoin:' || p_application_id::text;
  SELECT id INTO v_existing_id FROM core.passes
  WHERE tenant_id = p_organization_id AND issue_idempotency_key = v_idem_key AND deleted_at IS NULL
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('success', true, 'pass_id', v_existing_id, 'already_issued', true);
  END IF;

  v_days := LEAST(365, GREATEST(7, COALESCE(p_validity_days, 90)));
  INSERT INTO core.passes (
    tenant_id, customer_id, pass_name, pass_type, total_count, remaining_count,
    status, is_active, start_date, expires_at, issue_idempotency_key
  ) VALUES (
    p_organization_id,
    NULL,
    COALESCE(NULLIF(TRIM(p_pass_name), ''), '로테이션 파티 재참가 할인권') || ' (' || v_customer.name || ')',
    'COUNT_BASED',
    1,
    1,
    'active',
    true,
    CURRENT_DATE,
    CURRENT_DATE + v_days,
    v_idem_key
  ) RETURNING id INTO v_pass_id;

  RETURN jsonb_build_object('success', true, 'pass_id', v_pass_id, 'already_issued', false, 'expires_at', CURRENT_DATE + v_days);
END; $fn$;

REVOKE ALL ON FUNCTION core.issue_dating_rejoin_pass(uuid, uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.issue_dating_rejoin_pass(uuid, uuid, text, integer) TO authenticated;
