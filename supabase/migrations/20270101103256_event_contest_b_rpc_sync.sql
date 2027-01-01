-- Remote version: 20270101103256
-- ROLLBACK: DROP FUNCTION IF EXISTS core.sync_event_contest_participants(UUID, UUID, UUID[], UUID[]);

CREATE OR REPLACE FUNCTION core.sync_event_contest_participants(
  p_organization_id UUID,
  p_source_event_id UUID,
  p_participating_customer_ids UUID[],
  p_scoped_customer_ids UUID[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $fn$
DECLARE
  v_cid UUID;
  v_ex UUID[];
  v_nx UUID[];
  v_mg UUID[];
  v_cu RECORD;
  v_ord INT;
  v_cnt INT;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  v_cid := (core.ensure_event_contest_for_event(p_organization_id, p_source_event_id)->>'id')::uuid;

  SELECT COALESCE(array_agg(DISTINCT p::uuid), '{}') INTO v_ex
  FROM core.events e, jsonb_array_elements_text(COALESCE(e.metadata->'participantIds', '[]')) p
  WHERE e.id = p_source_event_id AND e.organization_id = p_organization_id
    AND p ~* '^[0-9a-f-]{36}$';

  SELECT COALESCE(array_agg(DISTINCT c.id), '{}') INTO v_nx
  FROM core.customers c
  WHERE c.organization_id = p_organization_id
    AND c.id = ANY(COALESCE(p_participating_customer_ids, '{}'))
    AND (p_scoped_customer_ids IS NULL OR c.id = ANY(p_scoped_customer_ids));

  IF p_scoped_customer_ids IS NULL THEN
    v_mg := v_nx;
  ELSE
    SELECT COALESCE(array_agg(DISTINCT id), '{}') INTO v_mg
    FROM (
      SELECT unnest(v_ex) id
      EXCEPT
      SELECT unnest(p_scoped_customer_ids)
      UNION
      SELECT unnest(v_nx)
    ) s;
  END IF;

  UPDATE core.events
  SET metadata = COALESCE(metadata, '{}') || jsonb_build_object('participantIds', v_mg),
      updated_at = now()
  WHERE id = p_source_event_id AND organization_id = p_organization_id;

  PERFORM 1 FROM core.event_contests WHERE id = v_cid FOR UPDATE;

  SELECT COALESCE(MAX(entry_order), 0) INTO v_ord
  FROM core.event_contest_entries
  WHERE contest_id = v_cid;

  FOR v_cu IN
    SELECT id, name FROM core.customers
    WHERE organization_id = p_organization_id AND id = ANY(v_nx)
    ORDER BY name, id
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM core.event_contest_entries
      WHERE contest_id = v_cid AND participant_id = v_cu.id
    ) THEN
      v_ord := v_ord + 1;
      INSERT INTO core.event_contest_entries (
        organization_id, contest_id, participant_id, participant_name,
        performance_piece, entry_order, status
      ) VALUES (
        p_organization_id, v_cid, v_cu.id, v_cu.name, '', v_ord, 'confirmed'
      );
    ELSE
      UPDATE core.event_contest_entries
      SET status = 'confirmed',
          participant_name = COALESCE(NULLIF(TRIM(v_cu.name), ''), participant_name)
      WHERE contest_id = v_cid AND participant_id = v_cu.id
        AND status IN ('pending', 'declined', 'registered');
    END IF;
  END LOOP;

  UPDATE core.event_contest_entries
  SET status = 'pending'
  WHERE contest_id = v_cid
    AND participant_id IS NOT NULL
    AND (p_scoped_customer_ids IS NULL OR participant_id = ANY(p_scoped_customer_ids))
    AND NOT (participant_id = ANY(v_nx))
    AND status IN ('confirmed', 'registered');

  SELECT COUNT(*)::int INTO v_cnt
  FROM core.event_contest_entries
  WHERE contest_id = v_cid
    AND status IN ('registered', 'confirmed', 'performed');

  RETURN jsonb_build_object(
    'contest_id', v_cid,
    'participant_ids', v_mg,
    'confirmed_count', v_cnt
  );
END;
$fn$;

REVOKE ALL ON FUNCTION core.sync_event_contest_participants(UUID,UUID,UUID[],UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.sync_event_contest_participants(UUID,UUID,UUID[],UUID[]) TO authenticated;
