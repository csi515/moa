-- moa-lint:strict
-- Remote version: 20270102000437
-- Phase A: Minimal Realtime projection table (excludes bank_info/price/title)

CREATE TABLE IF NOT EXISTS core.dating_event_live_states (
  event_id UUID PRIMARY KEY REFERENCES core.dating_events(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('recruiting', 'ongoing', 'voting', 'finished', 'cancelled')),
  current_round INTEGER NOT NULL DEFAULT 0 CHECK (current_round >= 0),
  round_ends_at TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dating_event_live_states_org
  ON core.dating_event_live_states (organization_id);

ALTER TABLE core.dating_event_live_states ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dating_event_live_states_staff_select ON core.dating_event_live_states;
DROP POLICY IF EXISTS dating_event_live_states_staff_insert ON core.dating_event_live_states;
DROP POLICY IF EXISTS dating_event_live_states_staff_update ON core.dating_event_live_states;
DROP POLICY IF EXISTS dating_event_live_states_staff_delete ON core.dating_event_live_states;

CREATE POLICY dating_event_live_states_staff_select ON core.dating_event_live_states
  FOR SELECT TO authenticated USING (core.is_org_staff_actor(organization_id));
CREATE POLICY dating_event_live_states_staff_insert ON core.dating_event_live_states
  FOR INSERT TO authenticated WITH CHECK (core.is_org_staff_actor(organization_id));
CREATE POLICY dating_event_live_states_staff_update ON core.dating_event_live_states
  FOR UPDATE TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));
CREATE POLICY dating_event_live_states_staff_delete ON core.dating_event_live_states
  FOR DELETE TO authenticated USING (core.is_org_staff_actor(organization_id));

REVOKE ALL ON TABLE core.dating_event_live_states FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE core.dating_event_live_states FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE core.dating_event_live_states TO authenticated;

CREATE OR REPLACE FUNCTION core.sync_dating_event_live_state()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public AS $fn$
BEGIN
  INSERT INTO core.dating_event_live_states (event_id, organization_id, status, current_round, round_ends_at, updated_at)
  VALUES (NEW.id, NEW.organization_id, NEW.status, NEW.current_round, NEW.round_ends_at, now())
  ON CONFLICT (event_id) DO UPDATE SET
    organization_id = EXCLUDED.organization_id,
    status = EXCLUDED.status,
    current_round = EXCLUDED.current_round,
    round_ends_at = EXCLUDED.round_ends_at,
    updated_at = now();
  RETURN NEW;
END; $fn$;

DROP TRIGGER IF EXISTS trg_sync_dating_event_live_state ON core.dating_events;
CREATE TRIGGER trg_sync_dating_event_live_state
  AFTER INSERT OR UPDATE OF status, current_round, round_ends_at ON core.dating_events
  FOR EACH ROW EXECUTE FUNCTION core.sync_dating_event_live_state();

DO $pub$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'core' AND tablename = 'dating_event_live_states'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE core.dating_event_live_states;
  END IF;
END $pub$;
