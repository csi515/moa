-- Fix claim_staff_invite enum cast and multi-role ON CONFLICT target (organization_id, user_id, role)
CREATE OR REPLACE FUNCTION core.claim_staff_invite(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_token_rec RECORD;
  v_role_id UUID;
  v_role_name TEXT := '직원';
  v_custom_role RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_token_rec
  FROM core.onboarding_tokens
  WHERE claim_token = p_token
    AND issuer_type = 'STORE_STAFF_INVITE'
    AND is_used = false
    AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Token not found, already used, or expired';
  END IF;

  INSERT INTO core.profiles (id, email)
  VALUES (v_uid, auth.jwt()->>'email')
  ON CONFLICT (id) DO NOTHING;

  v_role_id := NULLIF(v_token_rec.payload->>'role_id', '')::UUID;
  IF v_role_id IS NOT NULL THEN
    SELECT * INTO v_custom_role
    FROM core.tenant_roles
    WHERE id = v_role_id AND tenant_id = v_token_rec.tenant_id;

    IF FOUND THEN
      v_role_name := v_custom_role.name;
    ELSE
      v_role_id := NULL;
    END IF;
  END IF;

  -- Preserve owner role cleanly under multi-role unique(organization_id, user_id, role)
  IF EXISTS (
    SELECT 1
    FROM core.organization_members
    WHERE organization_id = v_token_rec.tenant_id
      AND user_id = v_uid
      AND role = 'owner'::core.member_role
  ) THEN
    UPDATE core.organization_members
    SET
      token_version = token_version + 1,
      is_active = true,
      updated_at = now()
    WHERE organization_id = v_token_rec.tenant_id
      AND user_id = v_uid
      AND role = 'owner'::core.member_role;
  ELSE
    INSERT INTO core.organization_members (
      organization_id, user_id, role, custom_role_id, token_version, is_active
    ) VALUES (
      v_token_rec.tenant_id, v_uid, 'staff'::core.member_role, v_role_id, 1, true
    )
    ON CONFLICT (organization_id, user_id, role) DO UPDATE SET
      custom_role_id = EXCLUDED.custom_role_id,
      token_version = core.organization_members.token_version + 1,
      is_active = true,
      updated_at = now();
  END IF;

  UPDATE core.onboarding_tokens
  SET is_used = true
  WHERE id = v_token_rec.id;

  RETURN jsonb_build_object(
    'success', true,
    'tenant_id', v_token_rec.tenant_id,
    'role_name', v_role_name
  );
END;
$$;
