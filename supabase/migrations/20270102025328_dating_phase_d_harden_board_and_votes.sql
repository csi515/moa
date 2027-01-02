-- Remote version: 20270102025328
-- Phase D: Privacy-safe candidates in participant board & hardened vote validation

CREATE OR REPLACE FUNCTION core.get_dating_participant_board(p_access_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_venue core.dating_venues%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_current_assignment JSONB;
  v_memos JSONB;
  v_candidates JSONB := '[]'::jsonb;
  v_my_votes JSONB := '[]'::jsonb;
BEGIN
  IF p_access_token IS NULL OR length(trim(p_access_token)) < 16 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;
  SELECT * INTO v_app FROM core.dating_applications WHERE access_token = trim(p_access_token);
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN'); END IF;
  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id;
  SELECT * INTO v_venue FROM core.dating_venues WHERE id = v_event.venue_id;
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  SELECT jsonb_build_object(
    'round_no', r.round_no, 'table_no', r.table_no, 'is_bye', r.is_bye,
    'partner_app_id', CASE WHEN v_customer.gender = 'M' THEN r.female_app_id ELSE r.male_app_id END,
    'partner_seat_code', pa.seat_code
  ) INTO v_current_assignment
  FROM core.dating_rotations r
  LEFT JOIN core.dating_applications pa ON pa.id = CASE WHEN v_customer.gender = 'M' THEN r.female_app_id ELSE r.male_app_id END
  WHERE r.event_id = v_event.id AND r.round_no = v_event.current_round AND (r.male_app_id = v_app.id OR r.female_app_id = v_app.id)
  LIMIT 1;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('target_app_id', m.target_app_id, 'rating', m.rating, 'note', m.note, 'updated_at', m.updated_at)), '[]'::jsonb)
  INTO v_memos FROM core.dating_memos m WHERE m.event_id = v_event.id AND m.author_app_id = v_app.id;

  IF v_app.status IN ('confirmed', 'checked_in') THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'app_id', a.id,
      'seat_code', a.seat_code,
      'gender', c.gender,
      'birth_year', c.birth_year,
      'job_title', c.job_title
    ) ORDER BY a.seat_code NULLS LAST, a.created_at ASC), '[]'::jsonb)
    INTO v_candidates
    FROM core.dating_applications a
    JOIN core.dating_customers c ON c.id = a.customer_id
    WHERE a.event_id = v_event.id
      AND a.organization_id = v_app.organization_id
      AND a.status IN ('confirmed', 'checked_in')
      AND c.gender <> v_customer.gender;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'target_app_id', v.target_app_id,
      'rank', v.rank,
      'message', v.message
    ) ORDER BY v.rank ASC), '[]'::jsonb)
    INTO v_my_votes
    FROM core.dating_votes v
    WHERE v.event_id = v_event.id AND v.voter_app_id = v_app.id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'application', jsonb_build_object(
      'id', v_app.id,
      'status', v_app.status,
      'seat_code', CASE WHEN v_app.status IN ('confirmed', 'checked_in') THEN v_app.seat_code ELSE NULL END,
      'gender', v_customer.gender,
      'name', v_customer.name
    ),
    'event', jsonb_build_object(
      'id', v_event.id, 'title', v_event.title, 'event_date', v_event.event_date,
      'status', v_event.status, 'current_round', v_event.current_round,
      'round_ends_at', v_event.round_ends_at, 'reveal_at', v_event.reveal_at,
      'price', v_event.price,
      'bank_info', CASE WHEN v_app.status IN ('approved', 'confirmed', 'checked_in') THEN v_event.bank_info ELSE NULL END,
      'venue_name', v_venue.name,
      'venue_address', CASE WHEN v_app.status IN ('confirmed', 'checked_in') THEN v_venue.address ELSE v_venue.region END
    ),
    'current_assignment', v_current_assignment,
    'memos', v_memos,
    'candidates', v_candidates,
    'my_votes', v_my_votes
  );
END; $fn$;

CREATE OR REPLACE FUNCTION core.submit_dating_votes(p_access_token text, p_votes jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_item JSONB;
  v_target_id UUID;
  v_rank INTEGER;
  v_valid_target BOOLEAN;
BEGIN
  IF p_access_token IS NULL OR length(trim(p_access_token)) < 16 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;
  SELECT * INTO v_app FROM core.dating_applications WHERE access_token = trim(p_access_token);
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN'); END IF;
  IF v_app.status NOT IN ('confirmed', 'checked_in') THEN
    RETURN jsonb_build_object('success', false, 'error', 'NOT_CONFIRMED');
  END IF;
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;
  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id;
  IF v_event.status NOT IN ('voting', 'ongoing') THEN
    RETURN jsonb_build_object('success', false, 'error', 'VOTING_CLOSED');
  END IF;
  IF jsonb_typeof(COALESCE(p_votes, '[]'::jsonb)) <> 'array' OR jsonb_array_length(COALESCE(p_votes, '[]'::jsonb)) > 3 THEN
    RETURN jsonb_build_object('success', false, 'error', 'MAX_3_VOTES');
  END IF;

  DELETE FROM core.dating_votes WHERE event_id = v_event.id AND voter_app_id = v_app.id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_votes, '[]'::jsonb)) LOOP
    v_target_id := (v_item->>'target_app_id')::UUID;
    v_rank := (v_item->>'rank')::INTEGER;
    IF v_rank IS NULL OR v_rank < 1 OR v_rank > 3 THEN CONTINUE; END IF;
    SELECT EXISTS (
      SELECT 1 FROM core.dating_applications ta
      JOIN core.dating_customers tc ON tc.id = ta.customer_id
      WHERE ta.id = v_target_id
        AND ta.event_id = v_event.id
        AND ta.organization_id = v_app.organization_id
        AND ta.status IN ('confirmed', 'checked_in')
        AND tc.gender <> v_customer.gender
    ) INTO v_valid_target;
    IF NOT v_valid_target THEN
      RETURN jsonb_build_object('success', false, 'error', 'INVALID_TARGET');
    END IF;
    INSERT INTO core.dating_votes (organization_id, event_id, voter_app_id, target_app_id, rank, message)
    VALUES (v_app.organization_id, v_event.id, v_app.id, v_target_id, v_rank, LEFT(COALESCE(v_item->>'message', ''), 200))
    ON CONFLICT (event_id, voter_app_id, target_app_id) DO NOTHING;
  END LOOP;

  UPDATE core.dating_votes v1 SET is_matched = EXISTS (
    SELECT 1 FROM core.dating_votes v2
    WHERE v2.event_id = v_event.id AND v2.voter_app_id = v1.target_app_id AND v2.target_app_id = v1.voter_app_id
  ) WHERE v1.event_id = v_event.id;

  RETURN jsonb_build_object('success', true);
END; $fn$;
