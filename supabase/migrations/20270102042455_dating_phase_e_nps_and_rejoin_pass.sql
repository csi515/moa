-- Remote version: 20270102042455
-- Phase E: Participant NPS survey submission RPC & idempotent rejoin discount pass issuance RPC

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

REVOKE ALL ON FUNCTION core.submit_dating_nps_response(text, integer, integer, integer, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION core.submit_dating_nps_response(text, integer, integer, integer, integer, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION core.issue_dating_rejoin_pass(
  p_organization_id uuid,
  p_application_id uuid,
  p_pass_name text DEFAULT '로테이션 파티 재참가 할인권',
  p_validity_days integer DEFAULT 90
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_idem_key TEXT;
  v_existing_id UUID;
  v_pass_id UUID;
  v_days INTEGER;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_app FROM core.dating_applications
  WHERE id = p_application_id AND organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  v_idem_key := 'dating_rejoin:' || p_application_id::text;
  SELECT id INTO v_existing_id FROM core.passes
  WHERE tenant_id = p_organization_id AND issue_idempotency_key = v_idem_key AND deleted_at IS NULL
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('success', true, 'pass_id', v_existing_id, 'already_issued', true);
  END IF;

  v_days := LEAST(365, GREATEST(7, COALESCE(p_validity_days, 90)));
  INSERT INTO core.passes (
    tenant_id, customer_id, pass_name, pass_type, total_count, remaining_count,
    status, is_active, start_date, expires_at, issue_idempotency_key
  ) VALUES (
    p_organization_id,
    NULL,
    COALESCE(NULLIF(TRIM(p_pass_name), ''), '로테이션 파티 재참가 할인권') || ' (' || v_customer.name || ')',
    'COUNT_BASED',
    1,
    1,
    'active',
    true,
    CURRENT_DATE,
    CURRENT_DATE + v_days,
    v_idem_key
  ) RETURNING id INTO v_pass_id;

  RETURN jsonb_build_object('success', true, 'pass_id', v_pass_id, 'already_issued', false, 'expires_at', CURRENT_DATE + v_days);
END; $fn$;

REVOKE ALL ON FUNCTION core.issue_dating_rejoin_pass(uuid, uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.issue_dating_rejoin_pass(uuid, uuid, text, integer) TO authenticated;
