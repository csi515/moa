-- Remote version: 20270101103206
-- ROLLBACK: DROP FUNCTION IF EXISTS core.import_local_recital_board_entries(UUID, UUID, JSONB, BOOLEAN);

CREATE OR REPLACE FUNCTION core.import_local_recital_board_entries(
  p_organization_id UUID,
  p_source_event_id UUID,
  p_entries JSONB,
  p_overwrite BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $fn$
DECLARE
  v_cid UUID;
  v_it JSONB;
  v_raw TEXT;
  v_sid UUID;
  v_nm TEXT;
  v_st TEXT;
  v_pc TEXT;
  v_fp BOOLEAN;
  v_eid UUID;
  v_ord INT;
  v_c INT := 0;
  v_u INT := 0;
  v_s INT := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_entries IS NULL OR jsonb_typeof(p_entries) <> 'array' THEN
    RAISE EXCEPTION 'p_entries must be array' USING ERRCODE = '22023';
  END IF;

  v_cid := (core.ensure_event_contest_for_event(p_organization_id, p_source_event_id)->>'id')::uuid;
  PERFORM 1 FROM core.event_contests WHERE id = v_cid FOR UPDATE;

  SELECT COALESCE(MAX(entry_order), 0) INTO v_ord
  FROM core.event_contest_entries
  WHERE contest_id = v_cid AND organization_id = p_organization_id;

  FOR v_it IN SELECT * FROM jsonb_array_elements(p_entries) LOOP
    v_raw := TRIM(COALESCE(v_it->>'studentId', ''));
    IF v_raw !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      v_s := v_s + 1;
      CONTINUE;
    END IF;
    v_sid := v_raw::uuid;
    SELECT cu.name INTO v_nm
    FROM core.customers cu
    WHERE cu.id = v_sid AND cu.organization_id = p_organization_id;
    IF NOT FOUND THEN
      v_s := v_s + 1;
      CONTINUE;
    END IF;

    v_st := CASE LOWER(TRIM(COALESCE(v_it->>'status', 'pending')))
      WHEN 'participating' THEN 'confirmed'
      WHEN 'confirmed' THEN 'confirmed'
      WHEN 'registered' THEN 'registered'
      WHEN 'performed' THEN 'performed'
      WHEN 'absent' THEN 'absent'
      WHEN 'declined' THEN 'declined'
      ELSE 'pending'
    END;
    v_pc := COALESCE(v_it->>'pieceTitle', '');
    v_fp := COALESCE((v_it->>'feePaid')::boolean, false);

    SELECT e.id INTO v_eid
    FROM core.event_contest_entries e
    WHERE e.contest_id = v_cid AND e.organization_id = p_organization_id AND e.participant_id = v_sid;

    IF NOT FOUND THEN
      v_ord := v_ord + 1;
      INSERT INTO core.event_contest_entries (
        organization_id, contest_id, participant_id, participant_name,
        performance_piece, entry_order, status, fee_paid_manual, updated_at
      ) VALUES (
        p_organization_id, v_cid, v_sid,
        COALESCE(NULLIF(TRIM(COALESCE(v_it->>'studentName', '')), ''), v_nm),
        v_pc, v_ord, v_st, v_fp, now()
      );
      v_c := v_c + 1;
    ELSIF COALESCE(p_overwrite, FALSE) THEN
      UPDATE core.event_contest_entries
      SET participant_name = COALESCE(NULLIF(TRIM(COALESCE(v_it->>'studentName', '')), ''), v_nm),
          performance_piece = v_pc,
          status = v_st,
          fee_paid_manual = v_fp,
          updated_at = now()
      WHERE id = v_eid AND organization_id = p_organization_id;
      v_u := v_u + 1;
    ELSE
      v_s := v_s + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'contest_id', v_cid,
    'created_count', v_c,
    'updated_count', v_u,
    'skipped_count', v_s
  );
END;
$fn$;

REVOKE ALL ON FUNCTION core.import_local_recital_board_entries(UUID, UUID, JSONB, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.import_local_recital_board_entries(UUID, UUID, JSONB, BOOLEAN) TO authenticated;
