-- Remote version: 20270102053452
-- Phase F (P0+P1): Vote atomicity/locking, token expiration & rotation, keyword cap & phone index, reciprocal match message

ALTER TABLE core.dating_applications
  ADD COLUMN IF NOT EXISTS access_token_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_dating_customers_org_phone_digits
  ON core.dating_customers (organization_id, (regexp_replace(phone, '[^0-9]', '', 'g')));

CREATE OR REPLACE FUNCTION core.is_dating_token_expired(
  p_token_expires_at TIMESTAMPTZ,
  p_event_date TIMESTAMPTZ,
  p_reveal_at TIMESTAMPTZ
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, pg_temp
AS $fn$
  SELECT COALESCE(
    p_token_expires_at,
    GREATEST(COALESCE(p_reveal_at, p_event_date), p_event_date) + interval '90 days'
  ) < now();
$fn$;

REVOKE ALL ON FUNCTION core.is_dating_token_expired(TIMESTAMPTZ, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION core.submit_dating_application(
  p_organization_id uuid,
  p_event_id uuid,
  p_name text,
  p_gender text,
  p_birth_year integer,
  p_phone text,
  p_contact_id text,
  p_job_title text DEFAULT NULL::text,
  p_company_name text DEFAULT NULL::text,
  p_verify_doc_url text DEFAULT NULL::text,
  p_blocked_keywords text[] DEFAULT '{}'::text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $fn$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_customer_id UUID;
  v_is_blacklisted BOOLEAN;
  v_app_id UUID;
  v_access_token TEXT;
  v_status TEXT;
  v_already_applied BOOLEAN := false;
  v_phone TEXT;
  v_name TEXT;
  v_contact_id TEXT;
  v_keywords TEXT[] := '{}'::text[];
  v_expires_at TIMESTAMPTZ;
BEGIN
  v_phone := regexp_replace(COALESCE(p_phone, ''), '[^0-9]', '', 'g');
  v_name := LEFT(TRIM(COALESCE(p_name, '')), 60);
  v_contact_id := LEFT(TRIM(COALESCE(p_contact_id, '')), 120);

  IF length(v_phone) < 9 OR length(v_phone) > 15
     OR v_name = ''
     OR v_contact_id = ''
     OR p_gender NOT IN ('M', 'F')
     OR p_birth_year IS NULL OR p_birth_year < 1950 OR p_birth_year > 2010 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_INPUT');
  END IF;

  SELECT COALESCE(array_agg(kw), '{}'::text[])
  INTO v_keywords
  FROM (
    SELECT DISTINCT LEFT(TRIM(elem), 30) AS kw
    FROM unnest(COALESCE(p_blocked_keywords, '{}'::text[])) AS elem
    WHERE TRIM(elem) <> ''
    LIMIT 20
  ) sub;

  SELECT * INTO v_event FROM core.dating_events
  WHERE id = p_event_id AND organization_id = p_organization_id;
  IF NOT FOUND OR v_event.status != 'recruiting' THEN
    RETURN jsonb_build_object('success', false, 'error', 'EVENT_NOT_RECRUITING');
  END IF;

  v_expires_at := GREATEST(COALESCE(v_event.reveal_at, v_event.event_date), v_event.event_date) + interval '90 days';

  SELECT id, is_blacklisted
  INTO v_customer_id, v_is_blacklisted
  FROM core.dating_customers
  WHERE organization_id = p_organization_id
    AND regexp_replace(phone, '[^0-9]', '', 'g') = v_phone
  FOR UPDATE
  LIMIT 1;

  IF FOUND THEN
    IF v_is_blacklisted THEN
      RETURN jsonb_build_object('success', false, 'error', 'BLACKLISTED_CUSTOMER');
    END IF;
    SELECT EXISTS (
      SELECT 1 FROM core.dating_applications
      WHERE event_id = p_event_id AND customer_id = v_customer_id
    ) INTO v_already_applied;
    IF v_already_applied THEN
      RETURN jsonb_build_object('success', false, 'error', 'ALREADY_APPLIED');
    END IF;
  ELSE
    INSERT INTO core.dating_customers (
      organization_id, name, gender, birth_year, phone, job_title, company_name, verify_doc_url, blocked_keywords
    ) VALUES (
      p_organization_id, v_name, p_gender, p_birth_year, v_phone,
      NULLIF(LEFT(TRIM(COALESCE(p_job_title, '')), 60), ''),
      NULLIF(LEFT(TRIM(COALESCE(p_company_name, '')), 80), ''),
      NULL,
      v_keywords
    )
    RETURNING id INTO v_customer_id;

    INSERT INTO core.dating_customer_contacts (organization_id, customer_id, contact_id)
    VALUES (p_organization_id, v_customer_id, v_contact_id)
    ON CONFLICT (customer_id) DO NOTHING;
  END IF;

  INSERT INTO core.dating_applications (organization_id, event_id, customer_id, status, access_token_expires_at)
  VALUES (p_organization_id, p_event_id, v_customer_id, 'pending', v_expires_at)
  RETURNING id, access_token, status INTO v_app_id, v_access_token, v_status;

  RETURN jsonb_build_object(
    'success', true,
    'application_id', v_app_id,
    'access_token', v_access_token,
    'status', v_status
  );
END; $fn$;

CREATE OR REPLACE FUNCTION core.rotate_dating_application_token(
  p_organization_id uuid,
  p_application_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $fn$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_new_token TEXT;
  v_new_expires TIMESTAMPTZ;
  v_event_id UUID;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT event_id INTO v_event_id
  FROM core.dating_applications
  WHERE id = p_application_id AND organization_id = p_organization_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_event FROM core.dating_events WHERE id = v_event_id;
  v_new_expires := GREATEST(COALESCE(v_event.reveal_at, v_event.event_date), v_event.event_date) + interval '90 days';
  IF v_new_expires < now() + interval '7 days' THEN
    v_new_expires := now() + interval '30 days';
  END IF;

  UPDATE core.dating_applications
  SET access_token = encode(gen_random_bytes(24), 'hex'),
      access_token_expires_at = v_new_expires,
      updated_at = now()
  WHERE id = p_application_id AND organization_id = p_organization_id
  RETURNING access_token INTO v_new_token;

  RETURN jsonb_build_object(
    'success', true,
    'access_token', v_new_token,
    'access_token_expires_at', v_new_expires
  );
END; $fn$;

REVOKE ALL ON FUNCTION core.rotate_dating_application_token(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.rotate_dating_application_token(uuid, uuid) TO authenticated;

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
  v_target_text TEXT;
  v_target_id UUID;
  v_rank INTEGER;
  v_message TEXT;
  v_valid_target BOOLEAN;
  v_seen_targets UUID[] := '{}'::uuid[];
  v_seen_ranks INTEGER[] := '{}'::integer[];
  v_clean_votes JSONB := '[]'::jsonb;
BEGIN
  IF p_access_token IS NULL OR length(trim(p_access_token)) < 16 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;
  SELECT * INTO v_app FROM core.dating_applications WHERE access_token = trim(p_access_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;
  IF v_app.status NOT IN ('confirmed', 'checked_in') THEN
    RETURN jsonb_build_object('success', false, 'error', 'NOT_CONFIRMED');
  END IF;

  -- Serialize concurrent vote updates per event to prevent race conditions/deadlocks
  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id FOR UPDATE;
  IF core.is_dating_token_expired(v_app.access_token_expires_at, v_event.event_date, v_event.reveal_at) THEN
    RETURN jsonb_build_object('success', false, 'error', 'TOKEN_EXPIRED');
  END IF;
  IF v_event.status NOT IN ('voting', 'ongoing') THEN
    RETURN jsonb_build_object('success', false, 'error', 'VOTING_CLOSED');
  END IF;

  IF jsonb_typeof(COALESCE(p_votes, '[]'::jsonb)) <> 'array' OR jsonb_array_length(COALESCE(p_votes, '[]'::jsonb)) > 3 THEN
    RETURN jsonb_build_object('success', false, 'error', 'MAX_3_VOTES');
  END IF;

  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  -- Validate ALL entries BEFORE deleting existing votes so invalid payloads never wipe saved votes
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_votes, '[]'::jsonb)) LOOP
    v_target_text := NULLIF(TRIM(COALESCE(v_item->>'target_app_id', '')), '');
    IF v_target_text IS NULL OR v_target_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      RETURN jsonb_build_object('success', false, 'error', 'INVALID_TARGET');
    END IF;
    v_target_id := v_target_text::UUID;

    IF COALESCE(v_item->>'rank', '') !~ '^[123]$' THEN
      RETURN jsonb_build_object('success', false, 'error', 'INVALID_RANK');
    END IF;
    v_rank := (v_item->>'rank')::INTEGER;

    IF v_target_id = ANY(v_seen_targets) OR v_rank = ANY(v_seen_ranks) THEN
      RETURN jsonb_build_object('success', false, 'error', 'DUPLICATE_SELECTION');
    END IF;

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

    v_message := LEFT(TRIM(COALESCE(v_item->>'message', '')), 200);
    v_seen_targets := array_append(v_seen_targets, v_target_id);
    v_seen_ranks := array_append(v_seen_ranks, v_rank);
    v_clean_votes := v_clean_votes || jsonb_build_array(jsonb_build_object(
      'target_app_id', v_target_id,
      'rank', v_rank,
      'message', v_message
    ));
  END LOOP;

  DELETE FROM core.dating_votes WHERE event_id = v_event.id AND voter_app_id = v_app.id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_clean_votes) LOOP
    INSERT INTO core.dating_votes (organization_id, event_id, voter_app_id, target_app_id, rank, message)
    VALUES (
      v_app.organization_id,
      v_event.id,
      v_app.id,
      (v_item->>'target_app_id')::UUID,
      (v_item->>'rank')::INTEGER,
      COALESCE(v_item->>'message', '')
    );
  END LOOP;

  UPDATE core.dating_votes v1 SET is_matched = EXISTS (
    SELECT 1 FROM core.dating_votes v2
    WHERE v2.event_id = v_event.id
      AND v2.voter_app_id = v1.target_app_id
      AND v2.target_app_id = v1.voter_app_id
  ) WHERE v1.event_id = v_event.id;

  RETURN jsonb_build_object('success', true);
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
  IF core.is_dating_token_expired(v_app.access_token_expires_at, v_event.event_date, v_event.reveal_at) THEN
    RETURN jsonb_build_object('success', false, 'error', 'TOKEN_EXPIRED');
  END IF;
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

CREATE OR REPLACE FUNCTION core.get_dating_match_results(p_access_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_is_revealed BOOLEAN;
  v_matches JSONB;
BEGIN
  IF p_access_token IS NULL OR length(trim(p_access_token)) < 16 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;
  SELECT * INTO v_app FROM core.dating_applications WHERE access_token = trim(p_access_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;

  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id;
  IF core.is_dating_token_expired(v_app.access_token_expires_at, v_event.event_date, v_event.reveal_at) THEN
    RETURN jsonb_build_object('success', false, 'error', 'TOKEN_EXPIRED');
  END IF;
  v_is_revealed := (now() >= v_event.reveal_at);

  IF NOT v_is_revealed THEN
    RETURN jsonb_build_object(
      'success', true,
      'revealed', false,
      'reveal_at', v_event.reveal_at,
      'matches', '[]'::jsonb
    );
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'target_app_id', a.id,
    'seat_code', a.seat_code,
    'name', c.name,
    'job_title', c.job_title,
    'contact_id', cc.contact_id,
    'message', NULLIF(TRIM(COALESCE(pv.message, '')), '')
  )), '[]'::jsonb)
  INTO v_matches
  FROM core.dating_votes v
  JOIN core.dating_applications a ON a.id = v.target_app_id
  JOIN core.dating_customers c ON c.id = a.customer_id
  LEFT JOIN core.dating_customer_contacts cc ON cc.customer_id = c.id
  LEFT JOIN core.dating_votes pv
    ON pv.event_id = v.event_id
   AND pv.voter_app_id = v.target_app_id
   AND pv.target_app_id = v.voter_app_id
  WHERE v.event_id = v_event.id
    AND v.voter_app_id = v_app.id
    AND v.is_matched = true;

  RETURN jsonb_build_object(
    'success', true,
    'revealed', true,
    'reveal_at', v_event.reveal_at,
    'matches', v_matches
  );
END; $fn$;

CREATE OR REPLACE FUNCTION core.submit_dating_nps_response(
  p_access_token text,
  p_nps_score integer,
  p_mc_rating integer DEFAULT NULL,
  p_venue_rating integer DEFAULT NULL,
  p_matching_rating integer DEFAULT NULL,
  p_feedback_text text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_score INTEGER;
  v_sentiment TEXT;
  v_app_tag TEXT;
  v_resp_id UUID;
BEGIN
  IF p_access_token IS NULL OR length(trim(p_access_token)) < 16 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;
  SELECT * INTO v_app FROM core.dating_applications WHERE access_token = trim(p_access_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;
  IF v_app.status NOT IN ('confirmed', 'checked_in') THEN
    RETURN jsonb_build_object('success', false, 'error', 'NOT_CONFIRMED');
  END IF;
  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id;
  IF core.is_dating_token_expired(v_app.access_token_expires_at, v_event.event_date, v_event.reveal_at) THEN
    RETURN jsonb_build_object('success', false, 'error', 'TOKEN_EXPIRED');
  END IF;
  IF v_event.nps_campaign_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'NPS_NOT_ENABLED');
  END IF;
  IF v_event.status NOT IN ('finished', 'voting') THEN
    RETURN jsonb_build_object('success', false, 'error', 'EVENT_NOT_FINISHED');
  END IF;

  v_app_tag := 'dating_app:' || v_app.id::text;
  IF EXISTS (
    SELECT 1 FROM core.nps_survey_responses
    WHERE organization_id = v_app.organization_id
      AND campaign_id = v_event.nps_campaign_id
      AND action_note = v_app_tag
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'ALREADY_SUBMITTED');
  END IF;

  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;
  v_score := LEAST(10, GREATEST(0, COALESCE(p_nps_score, 8)));
  v_sentiment := CASE
    WHEN v_score >= 9 THEN 'promoter'
    WHEN v_score >= 7 THEN 'passive'
    ELSE 'detractor'
  END;

  INSERT INTO core.nps_survey_responses (
    organization_id, campaign_id, respondent_name, respondent_phone, is_anonymous,
    nps_score, sentiment_category, instructor_rating, facility_rating, curriculum_rating,
    feedback_text, action_status, action_note
  ) VALUES (
    v_app.organization_id,
    v_event.nps_campaign_id,
    v_customer.name,
    v_customer.phone,
    false,
    v_score,
    v_sentiment,
    CASE WHEN p_mc_rating IS NULL THEN NULL ELSE LEAST(5, GREATEST(1, p_mc_rating)) END,
    CASE WHEN p_venue_rating IS NULL THEN NULL ELSE LEAST(5, GREATEST(1, p_venue_rating)) END,
    CASE WHEN p_matching_rating IS NULL THEN NULL ELSE LEAST(5, GREATEST(1, p_matching_rating)) END,
    NULLIF(LEFT(TRIM(COALESCE(p_feedback_text, '')), 500), ''),
    'unreviewed',
    v_app_tag
  ) RETURNING id INTO v_resp_id;

  RETURN jsonb_build_object('success', true, 'response_id', v_resp_id, 'sentiment', v_sentiment);
END; $fn$;
