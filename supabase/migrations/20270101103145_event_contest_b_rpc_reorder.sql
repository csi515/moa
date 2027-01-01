-- Remote version: 20270101103145
-- ROLLBACK: DROP FUNCTION IF EXISTS core.reorder_event_contest_entries(UUID, UUID, UUID[]);

CREATE OR REPLACE FUNCTION core.reorder_event_contest_entries(
  p_organization_id UUID,
  p_contest_id UUID,
  p_ordered_entry_ids UUID[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_id UUID;
  v_order INT := 0;
  v_seen UUID[] := ARRAY[]::UUID[];
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: organization staff privilege required' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM core.event_contests c
  WHERE c.id = p_contest_id AND c.organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contest not found in organization' USING ERRCODE = '22023';
  END IF;

  PERFORM e.id FROM core.event_contest_entries e
  WHERE e.contest_id = p_contest_id AND e.organization_id = p_organization_id
  ORDER BY e.entry_order ASC, e.created_at ASC, e.id ASC FOR UPDATE;

  FOREACH v_id IN ARRAY COALESCE(p_ordered_entry_ids, ARRAY[]::UUID[]) LOOP
    IF v_id IS NULL OR v_id = ANY(v_seen) THEN CONTINUE; END IF;
    IF EXISTS (
      SELECT 1 FROM core.event_contest_entries e
      WHERE e.id = v_id AND e.contest_id = p_contest_id AND e.organization_id = p_organization_id
    ) THEN
      v_order := v_order + 1;
      v_seen := array_append(v_seen, v_id);
      UPDATE core.event_contest_entries SET entry_order = v_order, updated_at = now()
      WHERE id = v_id AND contest_id = p_contest_id AND organization_id = p_organization_id;
    END IF;
  END LOOP;

  FOR v_id IN
    SELECT e.id FROM core.event_contest_entries e
    WHERE e.contest_id = p_contest_id AND e.organization_id = p_organization_id AND NOT (e.id = ANY(v_seen))
    ORDER BY e.entry_order ASC, e.created_at ASC, e.id ASC
  LOOP
    v_order := v_order + 1;
    UPDATE core.event_contest_entries SET entry_order = v_order, updated_at = now()
    WHERE id = v_id AND contest_id = p_contest_id AND organization_id = p_organization_id;
  END LOOP;

  RETURN jsonb_build_object('contest_id', p_contest_id, 'updated_count', v_order);
END;
$$;

REVOKE ALL ON FUNCTION core.reorder_event_contest_entries(UUID, UUID, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.reorder_event_contest_entries(UUID, UUID, UUID[]) TO authenticated;
