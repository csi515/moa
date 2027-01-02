-- Remote version: 20270102012152
-- Phase B: Verification/blacklist/cancel columns and tenant dating settings RPC

ALTER TABLE core.dating_customers
  ADD COLUMN IF NOT EXISTS verify_note TEXT NULL,
  ADD COLUMN IF NOT EXISTS blacklist_reason TEXT NULL;

ALTER TABLE core.dating_applications
  ADD COLUMN IF NOT EXISTS cancel_reason TEXT NULL,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS refund_status TEXT NOT NULL DEFAULT 'none';

DO $chk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'dating_applications_refund_status_check'
      AND conrelid = 'core.dating_applications'::regclass
  ) THEN
    ALTER TABLE core.dating_applications
      ADD CONSTRAINT dating_applications_refund_status_check
      CHECK (refund_status IN ('none', 'pending', 'refunded', 'forfeited'));
  END IF;
END $chk$;

CREATE OR REPLACE FUNCTION core.update_dating_org_settings(
  p_organization_id UUID,
  p_noshow_threshold INTEGER,
  p_doc_retention_days INTEGER
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_threshold INTEGER;
  v_retention INTEGER;
  v_merged JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  v_threshold := LEAST(10, GREATEST(1, COALESCE(p_noshow_threshold, 2)));
  v_retention := LEAST(365, GREATEST(7, COALESCE(p_doc_retention_days, 30)));
  UPDATE core.organizations
  SET settings = COALESCE(settings, '{}'::jsonb) || jsonb_build_object(
        'dating_noshow_threshold', v_threshold,
        'dating_verify_doc_retention_days', v_retention
      ),
      updated_at = now()
  WHERE id = p_organization_id
  RETURNING settings INTO v_merged;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found' USING ERRCODE = '22023';
  END IF;
  RETURN jsonb_build_object(
    'dating_noshow_threshold', v_threshold,
    'dating_verify_doc_retention_days', v_retention
  );
END; $fn$;

REVOKE ALL ON FUNCTION core.update_dating_org_settings(UUID, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.update_dating_org_settings(UUID, INTEGER, INTEGER) TO authenticated;
