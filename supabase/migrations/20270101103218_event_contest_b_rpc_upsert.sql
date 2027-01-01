-- Remote version: 20270101103218
-- ROLLBACK: DROP FUNCTION IF EXISTS core.upsert_event_contest_entry(UUID, UUID, UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, JSONB, NUMERIC, TEXT, BOOLEAN, INT);

CREATE OR REPLACE FUNCTION core.upsert_event_contest_entry(
  p_organization_id UUID,
  p_contest_id UUID,
  p_participant_id UUID,
  p_participant_name TEXT,
  p_status TEXT DEFAULT NULL,
  p_performance_piece TEXT DEFAULT NULL,
  p_fee_paid_manual BOOLEAN DEFAULT NULL,
  p_fee_note TEXT DEFAULT NULL,
  p_participation_memo TEXT DEFAULT NULL,
  p_score_details JSONB DEFAULT NULL,
  p_final_score NUMERIC DEFAULT NULL,
  p_award_title TEXT DEFAULT NULL,
  p_certificate_issued BOOLEAN DEFAULT NULL,
  p_entry_order INT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $fn$
DECLARE
  v_row core.event_contest_entries%ROWTYPE;
  v_ord INT;
  v_nm TEXT := TRIM(COALESCE(p_participant_name, ''));
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NOT NULL AND p_status NOT IN ('pending','declined','registered','confirmed','performed','absent') THEN
    RAISE EXCEPTION 'Invalid status: %', p_status USING ERRCODE = '22023';
  END IF;
  IF p_final_score IS NOT NULL AND p_final_score < 0 THEN
    RAISE EXCEPTION 'final_score must be >= 0' USING ERRCODE = '22023';
  END IF;
  IF p_entry_order IS NOT NULL AND p_entry_order < 1 THEN
    RAISE EXCEPTION 'entry_order must be >= 1' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM core.event_contests c
  WHERE c.id = p_contest_id AND c.organization_id = p_organization_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contest not found in organization' USING ERRCODE = '22023';
  END IF;

  IF p_participant_id IS NOT NULL THEN
    SELECT COALESCE(NULLIF(v_nm, ''), cu.name) INTO v_nm
    FROM core.customers cu
    WHERE cu.id = p_participant_id AND cu.organization_id = p_organization_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Customer not found in organization' USING ERRCODE = '22023';
    END IF;
  ELSIF v_nm = '' THEN
    RAISE EXCEPTION 'participant_name is required for external guests' USING ERRCODE = '22023';
  END IF;

  IF p_entry_order IS NOT NULL THEN
    v_ord := p_entry_order;
  ELSE
    SELECT COALESCE(MAX(e.entry_order), 0) + 1 INTO v_ord
    FROM core.event_contest_entries e
    WHERE e.contest_id = p_contest_id AND e.organization_id = p_organization_id;
  END IF;

  IF p_participant_id IS NULL THEN
    INSERT INTO core.event_contest_entries (
      organization_id, contest_id, participant_id, participant_name, performance_piece,
      entry_order, score_details, final_score, award_title, certificate_issued,
      status, fee_paid_manual, fee_note, participation_memo, updated_at
    ) VALUES (
      p_organization_id, p_contest_id, NULL, v_nm, COALESCE(p_performance_piece, ''),
      v_ord, COALESCE(p_score_details, '{}'::jsonb), COALESCE(p_final_score, 0),
      NULLIF(TRIM(COALESCE(p_award_title, '')), ''), COALESCE(p_certificate_issued, false),
      COALESCE(p_status, 'registered'), COALESCE(p_fee_paid_manual, false),
      NULLIF(TRIM(COALESCE(p_fee_note, '')), ''), NULLIF(TRIM(COALESCE(p_participation_memo, '')), ''), now()
    )
    RETURNING * INTO v_row;
  ELSE
    INSERT INTO core.event_contest_entries (
      organization_id, contest_id, participant_id, participant_name, performance_piece,
      entry_order, score_details, final_score, award_title, certificate_issued,
      status, fee_paid_manual, fee_note, participation_memo, updated_at
    ) VALUES (
      p_organization_id, p_contest_id, p_participant_id, v_nm, COALESCE(p_performance_piece, ''),
      v_ord, COALESCE(p_score_details, '{}'::jsonb), COALESCE(p_final_score, 0),
      NULLIF(TRIM(COALESCE(p_award_title, '')), ''), COALESCE(p_certificate_issued, false),
      COALESCE(p_status, 'confirmed'), COALESCE(p_fee_paid_manual, false),
      NULLIF(TRIM(COALESCE(p_fee_note, '')), ''), NULLIF(TRIM(COALESCE(p_participation_memo, '')), ''), now()
    )
    ON CONFLICT (contest_id, participant_id) WHERE participant_id IS NOT NULL DO UPDATE SET
      participant_name = COALESCE(NULLIF(TRIM(COALESCE(p_participant_name, '')), ''), core.event_contest_entries.participant_name),
      performance_piece = COALESCE(p_performance_piece, core.event_contest_entries.performance_piece),
      entry_order = COALESCE(p_entry_order, core.event_contest_entries.entry_order),
      score_details = COALESCE(p_score_details, core.event_contest_entries.score_details),
      final_score = COALESCE(p_final_score, core.event_contest_entries.final_score),
      award_title = CASE WHEN p_award_title IS NOT NULL THEN NULLIF(TRIM(p_award_title), '') ELSE core.event_contest_entries.award_title END,
      certificate_issued = COALESCE(p_certificate_issued, core.event_contest_entries.certificate_issued),
      status = COALESCE(p_status, core.event_contest_entries.status),
      fee_paid_manual = COALESCE(p_fee_paid_manual, core.event_contest_entries.fee_paid_manual),
      fee_note = CASE WHEN p_fee_note IS NOT NULL THEN NULLIF(TRIM(p_fee_note), '') ELSE core.event_contest_entries.fee_note END,
      participation_memo = CASE WHEN p_participation_memo IS NOT NULL THEN NULLIF(TRIM(p_participation_memo), '') ELSE core.event_contest_entries.participation_memo END,
      updated_at = now()
    RETURNING * INTO v_row;
  END IF;

  RETURN to_jsonb(v_row);
END;
$fn$;

REVOKE ALL ON FUNCTION core.upsert_event_contest_entry(UUID,UUID,UUID,TEXT,TEXT,TEXT,BOOLEAN,TEXT,TEXT,JSONB,NUMERIC,TEXT,BOOLEAN,INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.upsert_event_contest_entry(UUID,UUID,UUID,TEXT,TEXT,TEXT,BOOLEAN,TEXT,TEXT,JSONB,NUMERIC,TEXT,BOOLEAN,INT) TO authenticated;
