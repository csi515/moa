-- rotation_dating 외부 PWA 신청 RPC의 전화번호 기반 기존 신청 탈취(IDOR) 차단
-- 동일 event_id + customer_id 신청이 이미 존재하는 경우 기존 access_token 반환 및 프로필 덮어쓰기 금지

BEGIN;

CREATE OR REPLACE FUNCTION core.submit_dating_application(
  p_organization_id UUID,
  p_event_id UUID,
  p_name TEXT,
  p_gender TEXT,
  p_birth_year INTEGER,
  p_phone TEXT,
  p_contact_id TEXT,
  p_job_title TEXT DEFAULT NULL,
  p_company_name TEXT DEFAULT NULL,
  p_verify_doc_url TEXT DEFAULT NULL,
  p_blocked_keywords TEXT[] DEFAULT '{}'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_customer_id UUID;
  v_is_blacklisted BOOLEAN;
  v_app_id UUID;
  v_access_token TEXT;
  v_status TEXT;
  v_already_applied BOOLEAN := false;
BEGIN
  SELECT * INTO v_event
  FROM core.dating_events
  WHERE id = p_event_id AND organization_id = p_organization_id;
  IF NOT FOUND OR v_event.status != 'recruiting' THEN
    RETURN jsonb_build_object('success', false, 'error', 'EVENT_NOT_RECRUITING');
  END IF;

  -- 1) 기존 고객 조회: 이미 동일 회차에 신청 이력이 있으면 프로필/연락처 덮어쓰기 및 access_token 재발급 차단
  SELECT id, is_blacklisted
  INTO v_customer_id, v_is_blacklisted
  FROM core.dating_customers
  WHERE organization_id = p_organization_id AND phone = p_phone
  FOR UPDATE;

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

    UPDATE core.dating_customers
    SET name = p_name,
        job_title = COALESCE(p_job_title, job_title),
        company_name = COALESCE(p_company_name, company_name),
        verify_doc_url = COALESCE(p_verify_doc_url, verify_doc_url),
        blocked_keywords = COALESCE(p_blocked_keywords, '{}')
    WHERE id = v_customer_id;
  ELSE
    INSERT INTO core.dating_customers (
      organization_id, name, gender, birth_year, phone,
      job_title, company_name, verify_doc_url, blocked_keywords
    )
    VALUES (
      p_organization_id, p_name, p_gender, p_birth_year, p_phone,
      p_job_title, p_company_name, p_verify_doc_url, COALESCE(p_blocked_keywords, '{}')
    )
    RETURNING id, is_blacklisted INTO v_customer_id, v_is_blacklisted;
  END IF;

  INSERT INTO core.dating_customer_contacts (organization_id, customer_id, contact_id)
  VALUES (p_organization_id, v_customer_id, p_contact_id)
  ON CONFLICT (customer_id) DO UPDATE SET contact_id = EXCLUDED.contact_id;

  INSERT INTO core.dating_applications (organization_id, event_id, customer_id, status)
  VALUES (p_organization_id, p_event_id, v_customer_id, 'pending')
  RETURNING id, access_token, status INTO v_app_id, v_access_token, v_status;

  RETURN jsonb_build_object(
    'success', true,
    'application_id', v_app_id,
    'access_token', v_access_token,
    'status', v_status
  );
END;
$$;

COMMIT;
