-- ============================================================================
-- Phase 2: event_contest_hub (2-1 B안) Schema, Constraints, Indexes, Triggers, RLS
-- Remote version: 20270101103048
-- NOTE: ALTER-only migration (no new tables added; strict lint header omitted).
-- ROLLBACK REFERENCE:
--   supabase/rollbacks/ (restore *_org_access FOR ALL policies, drop new indexes/FK/checks/columns/triggers)
-- ============================================================================

ALTER TABLE core.event_contests
  ADD COLUMN IF NOT EXISTS source_event_id UUID NULL
  REFERENCES core.events(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_event_contests_org_source_event
  ON core.event_contests (organization_id, source_event_id)
  WHERE source_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_event_contests_source_event_id
  ON core.event_contests (source_event_id)
  WHERE source_event_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'core.event_contests'::regclass AND conname = 'chk_event_contests_category'
  ) THEN
    ALTER TABLE core.event_contests
      ADD CONSTRAINT chk_event_contests_category
      CHECK (event_category IN ('concert', 'contest', 'exhibition', 'tournament'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'core.event_contests'::regclass AND conname = 'chk_event_contests_status'
  ) THEN
    ALTER TABLE core.event_contests
      ADD CONSTRAINT chk_event_contests_status
      CHECK (status IN ('draft', 'open', 'in_progress', 'completed', 'archived'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'core.event_contests'::regclass AND conname = 'chk_event_contests_entry_fee_non_negative'
  ) THEN
    ALTER TABLE core.event_contests
      ADD CONSTRAINT chk_event_contests_entry_fee_non_negative
      CHECK (entry_fee >= 0);
  END IF;
END $$;

DROP TRIGGER IF EXISTS set_updated_at ON core.event_contests;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON core.event_contests
  FOR EACH ROW EXECUTE FUNCTION core.set_updated_at();

ALTER TABLE core.event_contest_entries
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS fee_paid_manual BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fee_note TEXT NULL,
  ADD COLUMN IF NOT EXISTS participation_memo TEXT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'core.event_contest_entries'::regclass AND conname = 'event_contest_entries_participant_id_fkey'
  ) THEN
    ALTER TABLE core.event_contest_entries
      ADD CONSTRAINT event_contest_entries_participant_id_fkey
      FOREIGN KEY (participant_id) REFERENCES core.customers(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'core.event_contest_entries'::regclass AND conname = 'chk_event_contest_entries_status'
  ) THEN
    ALTER TABLE core.event_contest_entries
      ADD CONSTRAINT chk_event_contest_entries_status
      CHECK (status IN ('pending', 'declined', 'registered', 'confirmed', 'performed', 'absent'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'core.event_contest_entries'::regclass AND conname = 'chk_event_contest_entries_entry_order_positive'
  ) THEN
    ALTER TABLE core.event_contest_entries
      ADD CONSTRAINT chk_event_contest_entries_entry_order_positive
      CHECK (entry_order >= 1);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'core.event_contest_entries'::regclass AND conname = 'chk_event_contest_entries_final_score_non_negative'
  ) THEN
    ALTER TABLE core.event_contest_entries
      ADD CONSTRAINT chk_event_contest_entries_final_score_non_negative
      CHECK (final_score >= 0);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_event_contest_entries_contest_participant
  ON core.event_contest_entries (contest_id, participant_id)
  WHERE participant_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_event_contest_entries_participant_id
  ON core.event_contest_entries (participant_id)
  WHERE participant_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_event_contest_entries_org_contest_status
  ON core.event_contest_entries (organization_id, contest_id, status);

DROP TRIGGER IF EXISTS set_updated_at ON core.event_contest_entries;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON core.event_contest_entries
  FOR EACH ROW EXECUTE FUNCTION core.set_updated_at();

ALTER TABLE core.event_contests ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.event_contest_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS event_contests_org_access ON core.event_contests;
DROP POLICY IF EXISTS event_contests_org_select ON core.event_contests;
DROP POLICY IF EXISTS event_contests_org_insert ON core.event_contests;
DROP POLICY IF EXISTS event_contests_org_update ON core.event_contests;
DROP POLICY IF EXISTS event_contests_org_delete ON core.event_contests;

CREATE POLICY event_contests_org_select ON core.event_contests
  FOR SELECT TO authenticated USING (core.is_org_staff_actor(organization_id));
CREATE POLICY event_contests_org_insert ON core.event_contests
  FOR INSERT TO authenticated WITH CHECK (core.is_org_staff_actor(organization_id));
CREATE POLICY event_contests_org_update ON core.event_contests
  FOR UPDATE TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));
CREATE POLICY event_contests_org_delete ON core.event_contests
  FOR DELETE TO authenticated USING (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS event_contest_entries_org_access ON core.event_contest_entries;
DROP POLICY IF EXISTS event_contest_entries_org_select ON core.event_contest_entries;
DROP POLICY IF EXISTS event_contest_entries_org_insert ON core.event_contest_entries;
DROP POLICY IF EXISTS event_contest_entries_org_update ON core.event_contest_entries;
DROP POLICY IF EXISTS event_contest_entries_org_delete ON core.event_contest_entries;

CREATE POLICY event_contest_entries_org_select ON core.event_contest_entries
  FOR SELECT TO authenticated USING (core.is_org_staff_actor(organization_id));
CREATE POLICY event_contest_entries_org_insert ON core.event_contest_entries
  FOR INSERT TO authenticated WITH CHECK (core.is_org_staff_actor(organization_id));
CREATE POLICY event_contest_entries_org_update ON core.event_contest_entries
  FOR UPDATE TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));
CREATE POLICY event_contest_entries_org_delete ON core.event_contest_entries
  FOR DELETE TO authenticated USING (core.is_org_staff_actor(organization_id));

REVOKE ALL ON TABLE core.event_contests FROM anon;
REVOKE ALL ON TABLE core.event_contest_entries FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE core.event_contests FROM authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE core.event_contest_entries FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE core.event_contests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE core.event_contest_entries TO authenticated;
