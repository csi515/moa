-- 1. 공개 상담 예약된 시간 슬롯 조회 RPC (개인정보 제외, 슬롯 문자열만 반환)
CREATE OR REPLACE FUNCTION core.get_booked_consultation_slots(
  p_org_id UUID
)
RETURNS TABLE (booked_slot TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
BEGIN
  RETURN QUERY
  SELECT DISTINCT
    COALESCE(
      NULLIF(trim(customer_metadata->>'preferred_time'), ''),
      NULLIF(trim(customer_metadata->>'preferred_schedule'), '')
    ) AS booked_slot
  FROM core.customer_join_requests
  WHERE organization_id = p_org_id
    AND request_type = 'consultation'
    AND status IN ('pending', 'approved')
    AND COALESCE(
      NULLIF(trim(customer_metadata->>'preferred_time'), ''),
      NULLIF(trim(customer_metadata->>'preferred_schedule'), '')
    ) IS NOT NULL;
END;
$$;

GRANT EXECUTE ON FUNCTION core.get_booked_consultation_slots(UUID) TO anon, authenticated;

COMMENT ON FUNCTION core.get_booked_consultation_slots(UUID) IS
  '공개 상담 페이지용 이미 신청된 상담 시간 슬롯 조회 (개인정보 미노출)';

-- 2. 공개 상담 신청 RPC에 동일 시간대 중복 신청 차단 로직 추가
CREATE OR REPLACE FUNCTION core.submit_public_consultation(
  p_org_id UUID,
  p_contact_name TEXT,
  p_contact_phone TEXT,
  p_message TEXT,
  p_preferred_time TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_consultation_request_id UUID;
  v_preferred_time TEXT;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM core.organizations
    WHERE id = p_org_id
      AND is_active = true
      AND lifecycle_status = 'active'
  ) THEN
    RAISE EXCEPTION 'Organization not found or inactive';
  END IF;

  IF trim(COALESCE(p_contact_name, '')) = '' OR trim(COALESCE(p_contact_phone, '')) = '' THEN
    RAISE EXCEPTION 'Contact name and phone are required';
  END IF;

  v_preferred_time := NULLIF(trim(COALESCE(p_preferred_time, '')), '');

  IF v_preferred_time IS NOT NULL THEN
    -- 동시 신청 레이스 컨디션 방지용 트랜잭션 락
    PERFORM pg_advisory_xact_lock(hashtext(p_org_id::text || ':consult:' || v_preferred_time));

    IF EXISTS (
      SELECT 1
      FROM core.customer_join_requests
      WHERE organization_id = p_org_id
        AND request_type = 'consultation'
        AND status IN ('pending', 'approved')
        AND COALESCE(
          NULLIF(trim(customer_metadata->>'preferred_time'), ''),
          NULLIF(trim(customer_metadata->>'preferred_schedule'), '')
        ) = v_preferred_time
    ) THEN
      RAISE EXCEPTION 'ALREADY_BOOKED_CONSULTATION_SLOT: 이미 해당 시간에 상담 신청이 완료되었습니다. 다른 시간을 선택해 주세요.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  INSERT INTO core.customer_join_requests (
    organization_id,
    applicant_user_id,
    applicant_name,
    applicant_phone,
    applicant_email,
    request_type,
    message,
    customer_metadata,
    status
  ) VALUES (
    p_org_id,
    auth.uid(),
    trim(p_contact_name),
    trim(p_contact_phone),
    '',
    'consultation',
    p_message,
    jsonb_build_object('source', 'public_qr', 'preferred_time', v_preferred_time),
    'pending'
  )
  RETURNING id INTO v_consultation_request_id;

  RETURN v_consultation_request_id;
END;
$$;

GRANT EXECUTE ON FUNCTION core.submit_public_consultation(UUID, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
