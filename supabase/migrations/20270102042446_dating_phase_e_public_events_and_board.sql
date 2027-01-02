-- Remote version: 20270102042446
-- Phase E: Return dynamic doc_retention_days in get_public_dating_events and NPS status in participant board

CREATE OR REPLACE FUNCTION core.get_public_dating_events(p_organization_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $fn$
DECLARE
  v_events JSONB;
  v_retention_days INTEGER;
BEGIN
  SELECT LEAST(365, GREATEST(7, COALESCE((settings->>'dating_verify_doc_retention_days')::INTEGER, 30)))
  INTO v_retention_days
  FROM core.organizations
  WHERE id = p_organization_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', e.id, 'title', e.title, 'theme', e.theme, 'event_date', e.event_date,
    'max_male', e.max_male, 'max_female', e.max_female,
    'male_confirmed', (SELECT COUNT(*) FROM core.dating_applications a JOIN core.dating_customers c ON c.id = a.customer_id WHERE a.event_id = e.id AND c.gender = 'M' AND a.status IN ('confirmed', 'checked_in')),
    'female_confirmed', (SELECT COUNT(*) FROM core.dating_applications a JOIN core.dating_customers c ON c.id = a.customer_id WHERE a.event_id = e.id AND c.gender = 'F' AND a.status IN ('confirmed', 'checked_in')),
    'price', e.price, 'status', e.status, 'reveal_at', e.reveal_at, 'venue_name', v.name, 'venue_region', v.region
  ) ORDER BY e.event_date ASC), '[]'::jsonb)
  INTO v_events
  FROM core.dating_events e LEFT JOIN core.dating_venues v ON v.id = e.venue_id
  WHERE e.organization_id = p_organization_id AND e.status IN ('recruiting', 'ongoing', 'voting');

  RETURN jsonb_build_object(
    'success', true,
    'doc_retention_days', COALESCE(v_retention_days, 30),
    'events', v_events
  );
END; $fn$;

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
  v_has_submitted_nps BOOLEAN := false;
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

  IF v_event.nps_campaign_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM core.nps_survey_responses r
      WHERE r.organization_id = v_app.organization_id
        AND r.campaign_id = v_event.nps_campaign_id
        AND r.action_note = 'dating_app:' || v_app.id::text
    ) INTO v_has_submitted_nps;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'application', jsonb_build_object(
      'id', v_app.id,
      'status', v_app.status,
      'seat_code', CASE WHEN v_app.status IN ('confirmed', 'checked_in') THEN v_app.seat_code ELSE NULL END,
      'gender', v_customer.gender,
      'name', v_customer.name,
      'has_verify_doc', v_customer.verify_doc_url IS NOT NULL,
      'verify_status', v_customer.verify_status,
      'verify_note', v_customer.verify_note,
      'has_submitted_nps', v_has_submitted_nps
    ),
    'event', jsonb_build_object(
      'id', v_event.id, 'title', v_event.title, 'event_date', v_event.event_date,
      'status', v_event.status, 'current_round', v_event.current_round,
      'round_ends_at', v_event.round_ends_at, 'reveal_at', v_event.reveal_at,
      'price', v_event.price,
      'nps_campaign_id', v_event.nps_campaign_id,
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
