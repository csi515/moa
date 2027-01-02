-- Remote version: 20270102000456
-- Phase A: Auto-purge batch RPCs for expired verification documents

CREATE OR REPLACE FUNCTION core.list_expired_dating_verify_docs(
  p_organization_id UUID,
  p_retention_days INTEGER DEFAULT 30
)
RETURNS TABLE (customer_id UUID, customer_name TEXT, verify_doc_url TEXT, last_event_date TIMESTAMPTZ)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.id, c.name, c.verify_doc_url, MAX(e.event_date) AS last_event_date
  FROM core.dating_customers c
  LEFT JOIN core.dating_applications a ON a.customer_id = c.id AND a.organization_id = p_organization_id
  LEFT JOIN core.dating_events e ON e.id = a.event_id AND e.organization_id = p_organization_id
  WHERE c.organization_id = p_organization_id
    AND c.verify_doc_url IS NOT NULL
  GROUP BY c.id, c.name, c.verify_doc_url
  HAVING COALESCE(MAX(e.event_date), c.updated_at) < now() - make_interval(days => GREATEST(0, COALESCE(p_retention_days, 30)))
     AND BOOL_AND(COALESCE(e.status IN ('finished', 'cancelled'), true));
END; $fn$;

REVOKE ALL ON FUNCTION core.list_expired_dating_verify_docs(UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.list_expired_dating_verify_docs(UUID, INTEGER) TO authenticated;

CREATE OR REPLACE FUNCTION core.record_dating_verify_doc_purge(
  p_organization_id UUID,
  p_customer_id UUID,
  p_retention_days INTEGER DEFAULT 30,
  p_reason TEXT DEFAULT 'auto_retention_expired'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_doc_path TEXT;
  v_log_id UUID;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT verify_doc_url INTO v_doc_path
  FROM core.dating_customers
  WHERE id = p_customer_id AND organization_id = p_organization_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found in organization' USING ERRCODE = '22023';
  END IF;
  IF v_doc_path IS NULL THEN
    RETURN jsonb_build_object('purged', false, 'reason', 'already_cleared');
  END IF;
  UPDATE core.dating_customers SET verify_doc_url = NULL, updated_at = now()
  WHERE id = p_customer_id AND organization_id = p_organization_id;
  INSERT INTO core.dating_doc_purge_logs (organization_id, customer_id, storage_path, retention_days, purged_reason, purged_by)
  VALUES (p_organization_id, p_customer_id, v_doc_path, GREATEST(0, COALESCE(p_retention_days, 30)), COALESCE(NULLIF(TRIM(p_reason), ''), 'auto_retention_expired'), auth.uid())
  RETURNING id INTO v_log_id;
  RETURN jsonb_build_object('purged', true, 'log_id', v_log_id, 'storage_path', v_doc_path);
END; $fn$;

REVOKE ALL ON FUNCTION core.record_dating_verify_doc_purge(UUID, UUID, INTEGER, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.record_dating_verify_doc_purge(UUID, UUID, INTEGER, TEXT) TO authenticated;
