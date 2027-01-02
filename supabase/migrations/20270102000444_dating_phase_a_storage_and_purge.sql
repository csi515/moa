-- moa-lint:strict
-- Remote version: 20270102000444
-- Phase A: Private Storage bucket (dating-verify-docs) & append-only purge audit log

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'dating-verify-docs',
  'dating-verify-docs',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS dating_verify_docs_staff_select ON storage.objects;
DROP POLICY IF EXISTS dating_verify_docs_staff_insert ON storage.objects;
DROP POLICY IF EXISTS dating_verify_docs_staff_delete ON storage.objects;

CREATE POLICY dating_verify_docs_staff_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'dating-verify-docs'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    AND core.is_org_staff_actor(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY dating_verify_docs_staff_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'dating-verify-docs'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    AND core.is_org_staff_actor(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY dating_verify_docs_staff_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'dating-verify-docs'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    AND core.is_org_staff_actor(((storage.foldername(name))[1])::uuid)
  );

CREATE TABLE IF NOT EXISTS core.dating_doc_purge_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  customer_id UUID NULL REFERENCES core.dating_customers(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  retention_days INTEGER NOT NULL DEFAULT 30 CHECK (retention_days >= 0),
  purged_reason TEXT NOT NULL DEFAULT 'auto_retention_expired',
  purged_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  purged_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dating_doc_purge_logs_org_date
  ON core.dating_doc_purge_logs (organization_id, purged_at DESC);

CREATE INDEX IF NOT EXISTS idx_dating_doc_purge_logs_customer_id
  ON core.dating_doc_purge_logs (customer_id) WHERE customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_dating_doc_purge_logs_purged_by
  ON core.dating_doc_purge_logs (purged_by) WHERE purged_by IS NOT NULL;

ALTER TABLE core.dating_doc_purge_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dating_doc_purge_logs_staff_select ON core.dating_doc_purge_logs;
DROP POLICY IF EXISTS dating_doc_purge_logs_staff_insert ON core.dating_doc_purge_logs;
CREATE POLICY dating_doc_purge_logs_staff_select ON core.dating_doc_purge_logs
  FOR SELECT TO authenticated USING (core.is_org_staff_actor(organization_id));
CREATE POLICY dating_doc_purge_logs_staff_insert ON core.dating_doc_purge_logs
  FOR INSERT TO authenticated WITH CHECK (core.is_org_staff_actor(organization_id));

REVOKE ALL ON TABLE core.dating_doc_purge_logs FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER, UPDATE, DELETE ON TABLE core.dating_doc_purge_logs FROM authenticated;
GRANT SELECT, INSERT ON TABLE core.dating_doc_purge_logs TO authenticated;
