-- Remote version: 20270102042507
-- Phase E: Service-role-only expired verify doc purge batch RPCs for daily-lifecycle-batch

CREATE OR REPLACE FUNCTION core.list_all_expired_dating_verify_docs_batch(p_limit integer DEFAULT 100)
RETURNS TABLE (
  organization_id uuid,
  customer_id uuid,
  verify_doc_url text,
  retention_days integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $fn$
BEGIN
  RETURN QUERY
  SELECT
    c.organization_id,
    c.id AS customer_id,
    c.verify_doc_url,
    LEAST(365, GREATEST(7, COALESCE((o.settings->>'dating_verify_doc_retention_days')::INTEGER, 30))) AS retention_days
  FROM core.dating_customers c
  JOIN core.organizations o ON o.id = c.organization_id
  LEFT JOIN core.dating_applications a ON a.customer_id = c.id AND a.organization_id = c.organization_id
  LEFT JOIN core.dating_events e ON e.id = a.event_id AND e.organization_id = c.organization_id
  WHERE c.verify_doc_url IS NOT NULL
  GROUP BY c.organization_id, c.id, c.verify_doc_url, o.settings
  HAVING COALESCE(MAX(e.event_date), c.updated_at) < now() - make_interval(days => LEAST(365, GREATEST(7, COALESCE((o.settings->>'dating_verify_doc_retention_days')::INTEGER, 30))))
     AND BOOL_AND(COALESCE(e.status IN ('finished', 'cancelled'), true))
  LIMIT LEAST(500, GREATEST(1, COALESCE(p_limit, 100)));
END; $fn$;

REVOKE ALL ON FUNCTION core.list_all_expired_dating_verify_docs_batch(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION core.list_all_expired_dating_verify_docs_batch(integer) TO service_role;

CREATE OR REPLACE FUNCTION core.record_dating_verify_doc_purge_service(
  p_organization_id uuid,
  p_customer_id uuid,
  p_retention_days integer DEFAULT 30,
  p_reason text DEFAULT 'auto_retention_expired'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $fn$
DECLARE
  v_doc_path TEXT;
  v_log_id UUID;
BEGIN
  SELECT verify_doc_url INTO v_doc_path
  FROM core.dating_customers
  WHERE id = p_customer_id AND organization_id = p_organization_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('purged', false, 'reason', 'not_found');
  END IF;
  IF v_doc_path IS NULL THEN
    RETURN jsonb_build_object('purged', false, 'reason', 'already_cleared');
  END IF;
  UPDATE core.dating_customers SET verify_doc_url = NULL, updated_at = now()
  WHERE id = p_customer_id AND organization_id = p_organization_id;
  INSERT INTO core.dating_doc_purge_logs (organization_id, customer_id, storage_path, retention_days, purged_reason, purged_by)
  VALUES (p_organization_id, p_customer_id, v_doc_path, LEAST(365, GREATEST(7, COALESCE(p_retention_days, 30))), COALESCE(NULLIF(TRIM(p_reason), ''), 'auto_retention_expired'), NULL)
  RETURNING id INTO v_log_id;
  RETURN jsonb_build_object('purged', true, 'log_id', v_log_id, 'storage_path', v_doc_path);
END; $fn$;

REVOKE ALL ON FUNCTION core.record_dating_verify_doc_purge_service(uuid, uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION core.record_dating_verify_doc_purge_service(uuid, uuid, integer, text) TO service_role;
