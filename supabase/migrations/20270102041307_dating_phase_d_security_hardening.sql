-- Remote version: 20270102041307
-- Phase D security hardening:
-- 1) submit_dating_application: ignore client-supplied p_verify_doc_url, validate/normalize inputs,
--    and prevent unauthenticated PII overwrites on existing customer records.
-- 2) upsert_dating_memo: enforce token length, confirmed status, and same-event opposite-gender target.
-- 3) sync_dating_event_live_state: revoke direct EXECUTE from PUBLIC, anon, and authenticated.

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

  SELECT * INTO v_event FROM core.dating_events
  WHERE id = p_event_id AND organization_id = p_organization_id;
  IF NOT FOUND OR v_event.status != 'recruiting' THEN
    RETURN jsonb_build_object('success', false, 'error', 'EVENT_NOT_RECRUITING');
  END IF;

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
      COALESCE(p_blocked_keywords, '{}')
    )
    RETURNING id INTO v_customer_id;

    INSERT INTO core.dating_customer_contacts (organization_id, customer_id, contact_id)
    VALUES (p_organization_id, v_customer_id, v_contact_id)
    ON CONFLICT (customer_id) DO NOTHING;
  END IF;

  INSERT INTO core.dating_applications (organization_id, event_id, customer_id, status)
  VALUES (p_organization_id, p_event_id, v_customer_id, 'pending')
  RETURNING id, access_token, status INTO v_app_id, v_access_token, v_status;

  RETURN jsonb_build_object(
    'success', true,
    'application_id', v_app_id,
    'access_token', v_access_token,
    'status', v_status
  );
END; $fn$;

CREATE OR REPLACE FUNCTION core.upsert_dating_memo(
  p_access_token text,
  p_target_app_id uuid,
  p_rating integer DEFAULT NULL::integer,
  p_note text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $fn$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_valid_target BOOLEAN;
  v_rating INTEGER;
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
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  SELECT EXISTS (
    SELECT 1 FROM core.dating_applications ta
    JOIN core.dating_customers tc ON tc.id = ta.customer_id
    WHERE ta.id = p_target_app_id
      AND ta.event_id = v_app.event_id
      AND ta.organization_id = v_app.organization_id
      AND ta.status IN ('confirmed', 'checked_in')
      AND tc.gender <> v_customer.gender
  ) INTO v_valid_target;
  IF NOT v_valid_target THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TARGET');
  END IF;

  v_rating := CASE WHEN p_rating IS NULL THEN NULL ELSE LEAST(5, GREATEST(1, p_rating)) END;

  INSERT INTO core.dating_memos (organization_id, event_id, author_app_id, target_app_id, rating, note)
  VALUES (v_app.organization_id, v_app.event_id, v_app.id, p_target_app_id, v_rating, LEFT(TRIM(COALESCE(p_note, '')), 500))
  ON CONFLICT (event_id, author_app_id, target_app_id)
  DO UPDATE SET rating = EXCLUDED.rating, note = EXCLUDED.note, updated_at = now();

  RETURN jsonb_build_object('success', true);
END; $fn$;

REVOKE ALL ON FUNCTION core.sync_dating_event_live_state() FROM PUBLIC, anon, authenticated;
