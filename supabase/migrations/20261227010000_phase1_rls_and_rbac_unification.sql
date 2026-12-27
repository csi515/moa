-- moa-lint:strict
-- ============================================================================
-- Phase 1: DB RLS 빈틈 보완 · RBAC 단일화 · Idempotency/PIN/Dating 방어
-- ============================================================================

-- 1. 키오스크 PIN 무작위 대입 방어용 내부 시도 기록 테이블
CREATE TABLE IF NOT EXISTS core.kiosk_pin_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  success BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_kiosk_pin_attempts_org_time
  ON core.kiosk_pin_attempts (organization_id, attempted_at DESC);

ALTER TABLE core.kiosk_pin_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON core.kiosk_pin_attempts FROM PUBLIC, anon, authenticated;

-- 2. 내부 전용 테이블 권한 재확정
REVOKE ALL ON core.guardian_link_attempts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON core.security_profile_email_snapshot FROM PUBLIC, anon, authenticated;

-- 3. 핵심 멤버십 판별 헬퍼에 deleted_at IS NULL 일괄 강제 (P1-04)
CREATE OR REPLACE FUNCTION core.has_any_org_role(
  org_id UUID,
  roles core.member_role[]
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, public
AS $$
  SELECT COALESCE(roles, ARRAY[]::core.member_role[]) <> ARRAY[]::core.member_role[]
    AND EXISTS (
      SELECT 1
      FROM core.organization_members m
      WHERE m.organization_id = org_id
        AND m.user_id = auth.uid()
        AND m.is_active = true
        AND m.deleted_at IS NULL
        AND m.role = ANY (roles)
    );
$$;

CREATE OR REPLACE FUNCTION core.is_org_member(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.organization_members m
    WHERE m.organization_id = org_id
      AND m.user_id = auth.uid()
      AND m.is_active = true
      AND m.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION core.get_my_staff_id(org_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, public
AS $$
  SELECT m.staff_id
  FROM core.organization_members m
  WHERE m.organization_id = org_id
    AND m.user_id = auth.uid()
    AND m.is_active = true
    AND m.deleted_at IS NULL
  ORDER BY
    CASE m.role
      WHEN 'owner'::core.member_role THEN 1
      WHEN 'admin'::core.member_role THEN 2
      WHEN 'manager'::core.member_role THEN 3
      WHEN 'staff'::core.member_role THEN 4
      WHEN 'instructor'::core.member_role THEN 5
      ELSE 99
    END,
    m.id
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION core.get_org_role(org_id UUID)
RETURNS core.member_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, public
AS $$
  SELECT m.role
  FROM core.organization_members m
  WHERE m.organization_id = org_id
    AND m.user_id = auth.uid()
    AND m.is_active = true
    AND m.deleted_at IS NULL
  ORDER BY
    CASE m.role
      WHEN 'owner'::core.member_role THEN 1
      WHEN 'admin'::core.member_role THEN 2
      WHEN 'manager'::core.member_role THEN 3
      WHEN 'staff'::core.member_role THEN 4
      WHEN 'instructor'::core.member_role THEN 5
      WHEN 'parent'::core.member_role THEN 6
      WHEN 'guardian'::core.member_role THEN 7
      WHEN 'member'::core.member_role THEN 8
      WHEN 'customer'::core.member_role THEN 9
      ELSE 99
    END,
    m.id
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION core.has_valid_owner_token(p_organization_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.organization_members m
    WHERE m.organization_id = p_organization_id
      AND m.user_id = auth.uid()
      AND m.is_active = true
      AND m.deleted_at IS NULL
      AND m.role = 'owner'::core.member_role
      AND m.token_version <= COALESCE(
        NULLIF(auth.jwt() ->> 'token_version', '')::int,
        NULLIF(auth.jwt() -> 'app_metadata' ->> 'token_version', '')::int,
        NULLIF(auth.jwt() -> 'user_metadata' ->> 'token_version', '')::int,
        1
      )
  );
$$;

CREATE OR REPLACE FUNCTION core.has_valid_staff_token(p_organization_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.organization_members m
    WHERE m.organization_id = p_organization_id
      AND m.user_id = auth.uid()
      AND m.is_active = true
      AND m.deleted_at IS NULL
      AND m.role IN (
        'owner'::core.member_role,
        'admin'::core.member_role,
        'manager'::core.member_role,
        'staff'::core.member_role,
        'instructor'::core.member_role
      )
      AND m.token_version <= COALESCE(
        NULLIF(auth.jwt() ->> 'token_version', '')::int,
        NULLIF(auth.jwt() -> 'app_metadata' ->> 'token_version', '')::int,
        NULLIF(auth.jwt() -> 'user_metadata' ->> 'token_version', '')::int,
        1
      )
  );
$$;

CREATE OR REPLACE FUNCTION core.member_has_feature_grant(
  p_org_id UUID,
  p_feature_key TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.organization_members m
    WHERE m.organization_id = p_org_id
      AND m.user_id = auth.uid()
      AND m.is_active = true
      AND m.deleted_at IS NULL
      AND (
        m.role = 'owner'
        OR COALESCE((m.feature_permissions ->> p_feature_key)::boolean, false)
      )
  );
$$;

-- 4. RBAC 권한 평가 단일화: feature_permissions + 양방향 aliases + 커스텀 직급 우선 (P1-03, P1-06)
CREATE OR REPLACE FUNCTION core.member_has_org_permission(
  p_org UUID,
  p_key TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = core, public, pg_catalog
AS $$
DECLARE
  v_canonical TEXT;
BEGIN
  IF p_org IS NULL OR p_key IS NULL OR btrim(p_key) = '' OR auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  v_canonical := core.resolve_canonical_permission(p_key);

  RETURN EXISTS (
    SELECT 1
    FROM core.organization_members m
    LEFT JOIN core.organization_roles r_org ON r_org.id = m.organization_role_id
    LEFT JOIN core.organization_roles r_custom ON r_custom.id = m.custom_role_id
    WHERE m.organization_id = p_org
      AND m.user_id = auth.uid()
      AND m.is_active = true
      AND m.deleted_at IS NULL
      AND (
        m.role = 'owner'::core.member_role
        OR COALESCE((m.feature_permissions ->> p_key)::boolean, false)
        OR (v_canonical <> p_key AND COALESCE((m.feature_permissions ->> v_canonical)::boolean, false))
        OR COALESCE((r_org.permissions ->> p_key)::boolean, false)
        OR COALESCE((r_custom.permissions ->> p_key)::boolean, false)
        OR (
          v_canonical <> p_key
          AND (
            COALESCE((r_org.permissions ->> v_canonical)::boolean, false)
            OR COALESCE((r_custom.permissions ->> v_canonical)::boolean, false)
          )
        )
        OR EXISTS (
          SELECT 1
          FROM core.permission_key_aliases a
          WHERE a.canonical_key = v_canonical
            AND (
              COALESCE((m.feature_permissions ->> a.legacy_key)::boolean, false)
              OR COALESCE((r_org.permissions ->> a.legacy_key)::boolean, false)
              OR COALESCE((r_custom.permissions ->> a.legacy_key)::boolean, false)
            )
        )
        OR (
          p_key IN ('grievances_manage', 'feedbacks:read_all')
          AND (
            COALESCE((m.feature_permissions ->> 'grievances_manage')::boolean, false)
            OR COALESCE((m.feature_permissions ->> 'feedbacks:read_all')::boolean, false)
            OR COALESCE((r_org.permissions ->> 'feedbacks:read_all')::boolean, false)
            OR COALESCE((r_custom.permissions ->> 'feedbacks:read_all')::boolean, false)
            OR COALESCE((r_org.permissions ->> 'grievances_manage')::boolean, false)
            OR COALESCE((r_custom.permissions ->> 'grievances_manage')::boolean, false)
          )
        )
        OR (
          p_key IN ('resources_manage', 'resources:manage')
          AND (
            COALESCE((m.feature_permissions ->> 'resources_manage')::boolean, false)
            OR COALESCE((m.feature_permissions ->> 'resources:manage')::boolean, false)
            OR COALESCE((r_org.permissions ->> 'resources:manage')::boolean, false)
            OR COALESCE((r_custom.permissions ->> 'resources:manage')::boolean, false)
            OR COALESCE((r_org.permissions ->> 'resources_manage')::boolean, false)
            OR COALESCE((r_custom.permissions ->> 'resources_manage')::boolean, false)
          )
        )
        OR (
          p_key IN ('shuttle:manage', 'shuttle:routes:manage', 'shuttle:dispatch:operate')
          AND (
            COALESCE((m.feature_permissions ->> 'shuttle:manage')::boolean, false)
            OR COALESCE((m.feature_permissions ->> 'shuttle:routes:manage')::boolean, false)
            OR COALESCE((m.feature_permissions ->> 'shuttle:dispatch:operate')::boolean, false)
            OR COALESCE((r_org.permissions ->> 'shuttle:manage')::boolean, false)
            OR COALESCE((r_custom.permissions ->> 'shuttle:manage')::boolean, false)
            OR COALESCE((r_org.permissions ->> 'shuttle:routes:manage')::boolean, false)
            OR COALESCE((r_custom.permissions ->> 'shuttle:routes:manage')::boolean, false)
            OR COALESCE((r_org.permissions ->> 'shuttle:dispatch:operate')::boolean, false)
            OR COALESCE((r_custom.permissions ->> 'shuttle:dispatch:operate')::boolean, false)
          )
        )
      )
  );
END;
$$;

-- P1-06: 일반 staff/instructor 기본 매출/리포트 읽기 제거 (Zero Implicit Default Read)
CREATE OR REPLACE FUNCTION core.role_has_default_permission(
  p_role core.member_role,
  p_permission TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, public
AS $$
  SELECT CASE
    WHEN p_role IN ('owner'::core.member_role, 'admin'::core.member_role, 'manager'::core.member_role) THEN
      core.is_known_permission(p_permission)
    WHEN p_role IN ('staff'::core.member_role, 'instructor'::core.member_role) THEN
      p_permission = ANY (ARRAY[
        'customers.read',
        'customers.write',
        'sales.create',
        'sales.refund',
        'locations.read',
        'rooms.read',
        'staff.read',
        'inventory.read'
      ]::text[])
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION core.member_has_permission(
  p_org UUID,
  p_key TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_canonical TEXT;
  v_has_custom_role BOOLEAN;
BEGIN
  IF p_org IS NULL OR p_key IS NULL OR btrim(p_key) = '' OR auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  IF core.is_org_owner(p_org) THEN
    RETURN true;
  END IF;

  v_canonical := core.resolve_canonical_permission(p_key);

  -- 1) 개인 feature_permissions + 커스텀 직급(organization_role_id/custom_role_id) + 양방향 aliases
  IF core.member_has_org_permission(p_org, p_key) THEN
    RETURN true;
  END IF;
  IF v_canonical <> p_key AND core.member_has_org_permission(p_org, v_canonical) THEN
    RETURN true;
  END IF;

  -- 2) 명시적 authorization_grants
  IF core.is_known_permission(v_canonical) AND EXISTS (
    SELECT 1
    FROM core.authorization_grants g
    WHERE g.organization_id = p_org
      AND g.user_id = auth.uid()
      AND g.permission = v_canonical
      AND g.is_active = true
      AND g.scope_type = 'organization'
  ) THEN
    RETURN true;
  END IF;

  -- 3) 커스텀 직급이 부여된 경우 기본 역할 권한으로 명시적 제한을 덮어쓰지 않음
  SELECT EXISTS (
    SELECT 1
    FROM core.organization_members m
    WHERE m.organization_id = p_org
      AND m.user_id = auth.uid()
      AND m.is_active = true
      AND m.deleted_at IS NULL
      AND (m.organization_role_id IS NOT NULL OR m.custom_role_id IS NOT NULL)
  ) INTO v_has_custom_role;

  IF v_has_custom_role THEN
    RETURN false;
  END IF;

  IF core.is_known_permission(v_canonical)
     AND core.has_permission(p_org, v_canonical, 'organization', NULL) THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

-- 5. 다중 사업장 LIMIT 1 버그 및 권한 상승/미보유 권한 부여 방지 (P1-03)
CREATE OR REPLACE FUNCTION core.assign_or_revoke_member_role(
  p_target_member_id UUID,
  p_new_role_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT ''
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tenant_id UUID;
  v_target_role VARCHAR(32);
  v_caller_role VARCHAR(32);
  v_caller_perms JSONB;
  v_new_role_perms JSONB;
  v_key TEXT;
  v_val TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  -- 대상 멤버로부터 소속 테넌트를 먼저 확정 (다중 사업장 LIMIT 1 오류 차단)
  SELECT organization_id, role::text
  INTO v_tenant_id, v_target_role
  FROM core.organization_members
  WHERE id = p_target_member_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION '대상 직원을 찾을 수 없습니다.' USING ERRCODE = 'P0002';
  END IF;

  IF v_target_role = 'owner' THEN
    RAISE EXCEPTION '대표 사업자의 권한은 수정하거나 회수할 수 없습니다.' USING ERRCODE = '42501';
  END IF;

  SELECT
    m.role::text,
    COALESCE(r_org.permissions, r_custom.permissions, '{}'::jsonb)
  INTO v_caller_role, v_caller_perms
  FROM core.organization_members m
  LEFT JOIN core.organization_roles r_org ON r_org.id = m.organization_role_id
  LEFT JOIN core.organization_roles r_custom ON r_custom.id = m.custom_role_id
  WHERE m.organization_id = v_tenant_id
    AND m.user_id = v_uid
    AND m.is_active = true
    AND m.deleted_at IS NULL
  ORDER BY
    CASE m.role WHEN 'owner' THEN 1 WHEN 'admin' THEN 2 WHEN 'manager' THEN 3 ELSE 9 END,
    m.id
  LIMIT 1;

  IF v_caller_role IS NULL THEN
    RAISE EXCEPTION '호출자의 멤버십 정보를 찾을 수 없습니다.' USING ERRCODE = '42501';
  END IF;

  IF v_caller_role != 'owner' AND NOT (
    COALESCE((v_caller_perms ->> 'roles:assign')::boolean, false) OR
    COALESCE((v_caller_perms ->> 'roles_assign')::boolean, false)
  ) THEN
    RAISE EXCEPTION '권한이 없습니다: 직급을 부여하거나 회수할 권한이 부여되지 않았습니다.' USING ERRCODE = '42501';
  END IF;

  IF v_caller_role != 'owner' AND p_new_role_id IS NOT NULL THEN
    SELECT permissions INTO v_new_role_perms
    FROM core.organization_roles
    WHERE id = p_new_role_id
      AND tenant_id = v_tenant_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION '부여하려는 직급을 찾을 수 없습니다.' USING ERRCODE = 'P0002';
    END IF;

    FOR v_key, v_val IN
      SELECT key, value::text
      FROM jsonb_each(v_new_role_perms)
      WHERE value::text = 'true'
    LOOP
      IF NOT COALESCE((v_caller_perms ->> v_key)::boolean, false) THEN
        RAISE EXCEPTION '권한 상승 방지: 본인이 보유하지 않은 권한(%)을 포함한 직급은 부여할 수 없습니다.', v_key USING ERRCODE = '42501';
      END IF;
    END LOOP;
  END IF;

  UPDATE core.organization_members
  SET organization_role_id = p_new_role_id,
      custom_role_id = p_new_role_id,
      token_version = COALESCE(token_version, 1) + 1,
      updated_at = now()
  WHERE id = p_target_member_id
    AND organization_id = v_tenant_id;

  INSERT INTO core.audit_logs (
    organization_id, actor_user_id, action, entity_type, entity_id, after_data
  ) VALUES (
    v_tenant_id,
    v_uid,
    CASE WHEN p_new_role_id IS NULL THEN 'ROLE_REVOKED' ELSE 'ROLE_ASSIGNED' END,
    'permissions',
    p_target_member_id::text,
    jsonb_build_object(
      'target_member_id', p_target_member_id,
      'assigned_role_id', p_new_role_id,
      'reason', COALESCE(p_reason, ''),
      'assigned_at', now()
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION core.transfer_organization_ownership(
  p_new_owner_member_id UUID,
  p_reason TEXT DEFAULT ''
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tenant_id UUID;
  v_caller_member_id UUID;
  v_caller_role VARCHAR(32);
  v_caller_perms JSONB;
  v_current_owner_member_id UUID;
  v_current_owner_user_id UUID;
  v_target_role VARCHAR(32);
  v_target_is_active BOOLEAN;
  v_target_user_id UUID;
  v_is_owner BOOLEAN;
  v_has_transfer_perm BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  -- 대상 멤버로부터 소속 테넌트를 먼저 확정 (다중 사업장 LIMIT 1 오류 차단)
  SELECT organization_id, role::text, is_active, user_id
  INTO v_tenant_id, v_target_role, v_target_is_active, v_target_user_id
  FROM core.organization_members
  WHERE id = p_new_owner_member_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '소유권을 이전할 대상 직원을 찾을 수 없습니다.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT v_target_is_active THEN
    RAISE EXCEPTION '비활성화된 직원에게는 소유권을 이전할 수 없습니다.' USING ERRCODE = '42501';
  END IF;

  IF v_target_role = 'owner' THEN
    RAISE EXCEPTION '대상 직원은 이미 대표 사업자입니다.' USING ERRCODE = '42501';
  END IF;

  SELECT
    m.id,
    m.role::text,
    COALESCE(r_org.permissions, r_custom.permissions, '{}'::jsonb)
  INTO v_caller_member_id, v_caller_role, v_caller_perms
  FROM core.organization_members m
  LEFT JOIN core.organization_roles r_org ON r_org.id = m.organization_role_id
  LEFT JOIN core.organization_roles r_custom ON r_custom.id = m.custom_role_id
  WHERE m.organization_id = v_tenant_id
    AND m.user_id = v_uid
    AND m.is_active = true
    AND m.deleted_at IS NULL
  ORDER BY
    CASE m.role WHEN 'owner' THEN 1 WHEN 'admin' THEN 2 WHEN 'manager' THEN 3 ELSE 9 END,
    m.id
  LIMIT 1;

  IF v_caller_role IS NULL THEN
    RAISE EXCEPTION '호출자의 멤버십 정보를 찾을 수 없습니다.' USING ERRCODE = '42501';
  END IF;

  v_is_owner := (v_caller_role = 'owner');
  v_has_transfer_perm := (
    COALESCE((v_caller_perms ->> 'ownership:transfer')::boolean, false) OR
    COALESCE((v_caller_perms ->> 'ownership_transfer')::boolean, false)
  );

  IF NOT (v_is_owner OR v_has_transfer_perm) THEN
    RAISE EXCEPTION '권한이 없습니다: 대표 사업자(owner) 또는 대표이사 변경 권한(ownership:transfer)을 위임받은 관리자만 소유권을 이전할 수 있습니다.' USING ERRCODE = '42501';
  END IF;

  SELECT id, user_id
  INTO v_current_owner_member_id, v_current_owner_user_id
  FROM core.organization_members
  WHERE organization_id = v_tenant_id
    AND role = 'owner'
    AND is_active = true
    AND deleted_at IS NULL
  LIMIT 1
  FOR UPDATE;

  PERFORM set_config('moa.transfer_ownership_in_progress', 'true', true);

  UPDATE core.organization_members
  SET role = 'owner',
      organization_role_id = NULL,
      custom_role_id = NULL,
      token_version = COALESCE(token_version, 1) + 1,
      updated_at = now()
  WHERE id = p_new_owner_member_id
    AND organization_id = v_tenant_id;

  IF v_current_owner_member_id IS NOT NULL AND v_current_owner_member_id != p_new_owner_member_id THEN
    UPDATE core.organization_members
    SET role = 'member',
        organization_role_id = NULL,
        custom_role_id = NULL,
        token_version = COALESCE(token_version, 1) + 1,
        updated_at = now()
    WHERE id = v_current_owner_member_id
      AND organization_id = v_tenant_id;
  END IF;

  INSERT INTO core.audit_logs (
    organization_id, actor_user_id, action, entity_type, entity_id, after_data
  ) VALUES (
    v_tenant_id,
    v_uid,
    CASE WHEN v_is_owner THEN 'OWNERSHIP_TRANSFERRED' ELSE 'OWNERSHIP_TRANSFERRED_BY_HR' END,
    'organization',
    v_tenant_id::text,
    jsonb_build_object(
      'actor_user_id', v_uid,
      'is_delegated_by_hr', NOT v_is_owner,
      'previous_owner_member_id', v_current_owner_member_id,
      'previous_owner_user_id', v_current_owner_user_id,
      'new_owner_member_id', p_new_owner_member_id,
      'new_owner_user_id', v_target_user_id,
      'reason', COALESCE(p_reason, ''),
      'transferred_at', now()
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION core.grant_member_feature_permission(
  p_target_member_id UUID,
  p_feature_key TEXT,
  p_enabled BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tenant_id UUID;
  v_target_role TEXT;
  v_caller_role VARCHAR(32);
  v_caller_perms JSONB;
  v_caller_features JSONB;
  v_allowed_keys TEXT[] := ARRAY[
    'resources:manage',
    'resources_manage',
    'volunteer:manage',
    'grievances_manage',
    'feedbacks:read_all',
    'shuttle:manage',
    'shuttle:routes:manage',
    'shuttle:dispatch:operate',
    'meal_survey:manage',
    'finance.read',
    'billing_invoices',
    'sales.read'
  ];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION '42501: Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_feature_key IS NULL OR NOT (p_feature_key = ANY(v_allowed_keys)) THEN
    RAISE EXCEPTION '40001: Unsupported feature permission key' USING ERRCODE = '22023';
  END IF;

  SELECT organization_id, role::text
  INTO v_tenant_id, v_target_role
  FROM core.organization_members
  WHERE id = p_target_member_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION '40401: Target member not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_target_role = 'owner' THEN
    RAISE EXCEPTION '42501: Cannot modify owner feature permissions' USING ERRCODE = '42501';
  END IF;

  SELECT
    m.role::text,
    COALESCE(r_org.permissions, r_custom.permissions, '{}'::jsonb),
    COALESCE(m.feature_permissions, '{}'::jsonb)
  INTO v_caller_role, v_caller_perms, v_caller_features
  FROM core.organization_members m
  LEFT JOIN core.organization_roles r_org ON r_org.id = m.organization_role_id
  LEFT JOIN core.organization_roles r_custom ON r_custom.id = m.custom_role_id
  WHERE m.organization_id = v_tenant_id
    AND m.user_id = v_uid
    AND m.is_active = true
    AND m.deleted_at IS NULL
  ORDER BY
    CASE m.role WHEN 'owner' THEN 1 WHEN 'admin' THEN 2 WHEN 'manager' THEN 3 ELSE 9 END,
    m.id
  LIMIT 1;

  IF v_caller_role IS NULL THEN
    RAISE EXCEPTION '42501: Caller not in same organization' USING ERRCODE = '42501';
  END IF;

  IF v_caller_role != 'owner' AND NOT (
    COALESCE((v_caller_perms ->> 'roles:assign')::boolean, false)
    OR COALESCE((v_caller_perms ->> 'roles_assign')::boolean, false)
  ) THEN
    RAISE EXCEPTION '42501: Only owner or authorized manager can grant feature permissions' USING ERRCODE = '42501';
  END IF;

  -- 위임 관리자는 본인이 보유하지 않은 기능 권한을 부여할 수 없음
  IF v_caller_role != 'owner' AND p_enabled = true THEN
    IF NOT (
      COALESCE((v_caller_perms ->> p_feature_key)::boolean, false)
      OR COALESCE((v_caller_features ->> p_feature_key)::boolean, false)
    ) THEN
      RAISE EXCEPTION '42501: Cannot grant feature permission not held by caller' USING ERRCODE = '42501';
    END IF;
  END IF;

  UPDATE core.organization_members
  SET feature_permissions = jsonb_set(
        COALESCE(feature_permissions, '{}'::jsonb),
        ARRAY[p_feature_key],
        to_jsonb(p_enabled)
      ),
      token_version = COALESCE(token_version, 1) + 1,
      updated_at = now()
  WHERE id = p_target_member_id;
END;
$$;

-- 6. 비활성 멤버 통과 7개 테이블 + passes + rotation_dating + payments/sales RLS 재정비 (P1-04, P1-05, P1-06)
DROP POLICY IF EXISTS "Members can view financial ledgers" ON core.financial_ledgers;
DROP POLICY IF EXISTS "Members can insert financial ledgers" ON core.financial_ledgers;
DROP POLICY IF EXISTS financial_ledgers_select ON core.financial_ledgers;
DROP POLICY IF EXISTS financial_ledgers_insert ON core.financial_ledgers;
CREATE POLICY financial_ledgers_select ON core.financial_ledgers
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id));
CREATE POLICY financial_ledgers_insert ON core.financial_ledgers
  FOR INSERT TO authenticated
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS "Members can view activities" ON core.activities;
DROP POLICY IF EXISTS "Members can insert activities" ON core.activities;
DROP POLICY IF EXISTS activities_select ON core.activities;
DROP POLICY IF EXISTS activities_insert ON core.activities;
CREATE POLICY activities_select ON core.activities
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id));
CREATE POLICY activities_insert ON core.activities
  FOR INSERT TO authenticated
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS "Members can view resource reservations" ON core.bookable_resource_reservations;
DROP POLICY IF EXISTS "Members can insert resource reservations" ON core.bookable_resource_reservations;
DROP POLICY IF EXISTS "Members can update resource reservations" ON core.bookable_resource_reservations;
CREATE POLICY bookable_resource_reservations_select ON core.bookable_resource_reservations
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR requested_by = auth.uid() OR core.is_my_customer(organization_id, customer_id));
CREATE POLICY bookable_resource_reservations_insert ON core.bookable_resource_reservations
  FOR INSERT TO authenticated
  WITH CHECK (core.is_org_staff_actor(organization_id) OR requested_by = auth.uid());
CREATE POLICY bookable_resource_reservations_update ON core.bookable_resource_reservations
  FOR UPDATE TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR requested_by = auth.uid())
  WITH CHECK (core.is_org_staff_actor(organization_id) OR requested_by = auth.uid());

DROP POLICY IF EXISTS "Members can view fsm logs" ON core.fsm_transition_logs;
DROP POLICY IF EXISTS "Members can insert fsm logs" ON core.fsm_transition_logs;
CREATE POLICY fsm_transition_logs_select ON core.fsm_transition_logs
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id));
CREATE POLICY fsm_transition_logs_insert ON core.fsm_transition_logs
  FOR INSERT TO authenticated
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS "Members can view generic entity records" ON core.generic_entity_records;
DROP POLICY IF EXISTS "Members can insert generic entity records" ON core.generic_entity_records;
DROP POLICY IF EXISTS "Members can update generic entity records" ON core.generic_entity_records;
DROP POLICY IF EXISTS "Members can delete generic entity records" ON core.generic_entity_records;
CREATE POLICY generic_entity_records_select ON core.generic_entity_records
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id));
CREATE POLICY generic_entity_records_insert ON core.generic_entity_records
  FOR INSERT TO authenticated
  WITH CHECK (core.is_org_staff_actor(organization_id));
CREATE POLICY generic_entity_records_update ON core.generic_entity_records
  FOR UPDATE TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));
CREATE POLICY generic_entity_records_delete ON core.generic_entity_records
  FOR DELETE TO authenticated
  USING (core.is_org_admin(organization_id));

DROP POLICY IF EXISTS organization_roles_owner_write ON core.organization_roles;
CREATE POLICY organization_roles_owner_write ON core.organization_roles
  FOR ALL TO authenticated
  USING (core.is_org_owner(tenant_id))
  WITH CHECK (core.is_org_owner(tenant_id));

DROP POLICY IF EXISTS organizations_owner_update_settings ON core.organizations;
CREATE POLICY organizations_owner_update_settings ON core.organizations
  FOR UPDATE TO authenticated
  USING (core.is_org_owner(id))
  WITH CHECK (core.is_org_owner(id));

-- passes 과다 권한 상향 (P1-05)
DROP POLICY IF EXISTS passes_member_all ON core.passes;
CREATE POLICY passes_staff_select ON core.passes
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(tenant_id));
CREATE POLICY passes_staff_insert ON core.passes
  FOR INSERT TO authenticated
  WITH CHECK (core.is_org_staff_actor(tenant_id));
CREATE POLICY passes_staff_update ON core.passes
  FOR UPDATE TO authenticated
  USING (core.is_org_staff_actor(tenant_id))
  WITH CHECK (core.is_org_staff_actor(tenant_id));
CREATE POLICY passes_admin_delete ON core.passes
  FOR DELETE TO authenticated
  USING (core.is_org_admin(tenant_id));

-- payments / sales 열람 권한 정비 (기본 원장 + 명시 위임 + 본인/보호자 조회 보존) (P1-06)
DROP POLICY IF EXISTS payments_select ON core.payments;
CREATE POLICY payments_select ON core.payments
  FOR SELECT TO authenticated
  USING (
    core.has_valid_owner_token(organization_id)
    OR (
      core.has_valid_staff_token(organization_id)
      AND (
        core.member_has_org_permission(organization_id, 'finance.read')
        OR core.member_has_org_permission(organization_id, 'billing_invoices')
      )
    )
    OR core.parent_owns_student(organization_id, customer_id)
    OR EXISTS (
      SELECT 1
      FROM core.customers c
      WHERE c.id = payments.customer_id
        AND c.organization_id = payments.organization_id
        AND (c.user_id = auth.uid() OR c.auth_user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS payments_dynamic_finance_rbac ON core.payments;
CREATE POLICY payments_dynamic_finance_rbac_select ON core.payments
  AS RESTRICTIVE
  FOR SELECT TO authenticated
  USING (
    core.is_org_owner(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'billing_invoices')
    OR core.parent_owns_student(organization_id, customer_id)
    OR core.is_my_customer(organization_id, customer_id)
  );
CREATE POLICY payments_dynamic_finance_rbac_write ON core.payments
  AS RESTRICTIVE
  FOR ALL TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'billing_invoices')
    OR core.parent_owns_student(organization_id, customer_id)
    OR core.is_my_customer(organization_id, customer_id)
  )
  WITH CHECK (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'billing_invoices')
    OR core.member_has_org_permission(organization_id, 'sales.create')
  );

DROP POLICY IF EXISTS core_sales_select ON core.sales;
CREATE POLICY core_sales_select ON core.sales
  FOR SELECT TO authenticated
  USING (
    core.has_valid_owner_token(organization_id)
    OR (
      core.has_valid_staff_token(organization_id)
      AND (
        core.member_has_org_permission(organization_id, 'finance.read')
        OR core.member_has_org_permission(organization_id, 'billing_invoices')
        OR core.member_has_org_permission(organization_id, 'sales.read')
        OR core.member_has_org_permission(organization_id, 'sales')
      )
    )
    OR (
      customer_id IS NOT NULL
      AND (
        core.is_my_customer(organization_id, customer_id)
        OR core.parent_owns_student(organization_id, customer_id)
      )
    )
  );

DROP POLICY IF EXISTS sales_dynamic_finance_rbac ON core.sales;
CREATE POLICY sales_dynamic_finance_rbac_select ON core.sales
  AS RESTRICTIVE
  FOR SELECT TO authenticated
  USING (
    core.is_org_owner(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'billing_invoices')
    OR core.member_has_org_permission(organization_id, 'sales.read')
    OR core.member_has_org_permission(organization_id, 'sales')
    OR (
      customer_id IS NOT NULL
      AND (
        core.is_my_customer(organization_id, customer_id)
        OR core.parent_owns_student(organization_id, customer_id)
      )
    )
  );
CREATE POLICY sales_dynamic_finance_rbac_write ON core.sales
  AS RESTRICTIVE
  FOR ALL TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'sales.read')
    OR (
      customer_id IS NOT NULL
      AND (
        core.is_my_customer(organization_id, customer_id)
        OR core.parent_owns_student(organization_id, customer_id)
      )
    )
  )
  WITH CHECK (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'sales.create')
    OR core.member_has_org_permission(organization_id, 'finance.read')
  );

-- rotation_dating RLS 및 RPC -> is_org_staff_actor 상향 (P1-05)
DROP POLICY IF EXISTS dating_venues_erp_all ON core.dating_venues;
CREATE POLICY dating_venues_erp_all ON core.dating_venues
  FOR ALL TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS dating_customers_erp_all ON core.dating_customers;
CREATE POLICY dating_customers_erp_all ON core.dating_customers
  FOR ALL TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS dating_customer_contacts_erp_all ON core.dating_customer_contacts;
CREATE POLICY dating_customer_contacts_erp_all ON core.dating_customer_contacts
  FOR ALL TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS dating_events_erp_all ON core.dating_events;
CREATE POLICY dating_events_erp_all ON core.dating_events
  FOR ALL TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS dating_applications_erp_all ON core.dating_applications;
CREATE POLICY dating_applications_erp_all ON core.dating_applications
  FOR ALL TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS dating_rotations_erp_all ON core.dating_rotations;
CREATE POLICY dating_rotations_erp_all ON core.dating_rotations
  FOR ALL TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS dating_votes_erp_select ON core.dating_votes;
CREATE POLICY dating_votes_erp_select ON core.dating_votes
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id));

CREATE OR REPLACE FUNCTION core.process_dating_application_atomic(
  p_application_id UUID,
  p_action TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_app core.dating_applications%ROWTYPE;
  v_event core.dating_events%ROWTYPE;
  v_customer core.dating_customers%ROWTYPE;
  v_confirmed_count INTEGER;
  v_max_seat_num INTEGER;
  v_max_quota INTEGER;
  v_seat_code TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN');
  END IF;

  SELECT * INTO v_app FROM core.dating_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'APPLICATION_NOT_FOUND'); END IF;
  IF NOT core.is_org_staff_actor(v_app.organization_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN');
  END IF;
  SELECT * INTO v_event FROM core.dating_events WHERE id = v_app.event_id FOR UPDATE;
  SELECT * INTO v_customer FROM core.dating_customers WHERE id = v_app.customer_id;

  IF p_action = 'approve' THEN
    IF v_app.status NOT IN ('pending', 'waitlist') THEN RETURN jsonb_build_object('success', false, 'error', 'INVALID_STATE_TRANSITION'); END IF;
    UPDATE core.dating_applications SET status = 'approved', approved_at = now() WHERE id = p_application_id;
    UPDATE core.dating_customers SET verify_status = 'verified' WHERE id = v_customer.id;
    RETURN jsonb_build_object('success', true, 'status', 'approved');
  ELSIF p_action = 'confirm' THEN
    IF v_app.status IN ('confirmed', 'checked_in') THEN RETURN jsonb_build_object('success', true, 'status', v_app.status, 'seat_code', v_app.seat_code, 'idempotent', true); END IF;
    IF v_app.status NOT IN ('approved', 'waitlist') THEN RETURN jsonb_build_object('success', false, 'error', 'MUST_BE_APPROVED_FIRST'); END IF;
    v_max_quota := CASE WHEN v_customer.gender = 'M' THEN v_event.max_male ELSE v_event.max_female END;
    SELECT COUNT(*) INTO v_confirmed_count FROM core.dating_applications a JOIN core.dating_customers c ON c.id = a.customer_id
    WHERE a.event_id = v_event.id AND c.gender = v_customer.gender AND a.status IN ('confirmed', 'checked_in');
    IF v_confirmed_count >= v_max_quota THEN
      UPDATE core.dating_applications SET status = 'waitlist' WHERE id = p_application_id;
      RETURN jsonb_build_object('success', true, 'status', 'waitlist', 'reason', 'GENDER_QUOTA_FULL');
    END IF;
    SELECT COALESCE(MAX(NULLIF(regexp_replace(a.seat_code, '[^0-9]', '', 'g'), '')::INTEGER), 0) INTO v_max_seat_num
    FROM core.dating_applications a JOIN core.dating_customers c ON c.id = a.customer_id
    WHERE a.event_id = v_event.id AND c.gender = v_customer.gender AND a.seat_code IS NOT NULL;
    v_seat_code := v_customer.gender || '-' || LPAD((v_max_seat_num + 1)::TEXT, 2, '0');
    UPDATE core.dating_applications SET status = 'confirmed', seat_code = v_seat_code, confirmed_at = now() WHERE id = p_application_id;
    RETURN jsonb_build_object('success', true, 'status', 'confirmed', 'seat_code', v_seat_code);
  ELSIF p_action = 'check_in' THEN
    IF v_app.status NOT IN ('confirmed', 'checked_in') THEN RETURN jsonb_build_object('success', false, 'error', 'MUST_BE_CONFIRMED_FIRST'); END IF;
    UPDATE core.dating_applications SET status = 'checked_in', checked_in_at = COALESCE(checked_in_at, now()) WHERE id = p_application_id;
    RETURN jsonb_build_object('success', true, 'status', 'checked_in', 'seat_code', v_app.seat_code);
  ELSIF p_action = 'reject' THEN
    IF v_app.status IN ('confirmed', 'checked_in') THEN RETURN jsonb_build_object('success', false, 'error', 'CANNOT_REJECT_CONFIRMED'); END IF;
    UPDATE core.dating_applications SET status = 'rejected' WHERE id = p_application_id;
    UPDATE core.dating_customers SET verify_status = 'rejected' WHERE id = v_customer.id;
    RETURN jsonb_build_object('success', true, 'status', 'rejected');
  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_ACTION');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION core.save_dating_rotations_atomic(
  p_organization_id UUID,
  p_event_id UUID,
  p_slots JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_item JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN');
  END IF;
  SELECT * INTO v_event FROM core.dating_events WHERE id = p_event_id AND organization_id = p_organization_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'EVENT_NOT_FOUND'); END IF;
  DELETE FROM core.dating_rotations WHERE event_id = p_event_id AND organization_id = p_organization_id;
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_slots, '[]'::jsonb)) LOOP
    INSERT INTO core.dating_rotations (organization_id, event_id, round_no, table_no, male_app_id, female_app_id, is_bye)
    VALUES (p_organization_id, p_event_id, (v_item->>'round_no')::INTEGER, NULLIF(v_item->>'table_no', '')::INTEGER, NULLIF(v_item->>'male_app_id', '')::UUID, NULLIF(v_item->>'female_app_id', '')::UUID, COALESCE((v_item->>'is_bye')::BOOLEAN, false));
  END LOOP;
  RETURN jsonb_build_object('success', true);
END;
$$;

-- 7. 잔존 {public} RLS 정책 전부 TO authenticated 전환 + RLS 평가용 헬퍼도 anon 회수
DO $$
DECLARE
  v_pol RECORD;
  v_rls_helpers TEXT[] := ARRAY[
    'has_any_org_role', 'has_org_role', 'has_permission',
    'has_valid_owner_token', 'has_valid_staff_token', 'is_known_permission',
    'is_my_customer', 'is_my_student', 'is_org_admin', 'is_org_member',
    'is_org_owner', 'is_org_owner_or_admin', 'is_org_parent', 'is_org_staff',
    'is_org_staff_actor', 'is_student_org_admin', 'is_student_owner',
    'get_my_parent_customer_id', 'get_my_parent_id', 'get_my_staff_id',
    'get_my_student_customer_id', 'get_org_role', 'org_rbac_scope_fail_closed',
    'parent_child_in_service', 'parent_owns_customer', 'parent_owns_student',
    'resolve_canonical_permission', 'rls_staff_or_admin', 'role_has_default_permission',
    'staff_can_access_event', 'staff_owns_customer', 'staff_owns_service',
    'member_has_feature_grant', 'member_has_org_permission', 'member_has_permission'
  ];
  v_fn RECORD;
BEGIN
  FOR v_pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname IN ('core', 'piano', 'public')
      AND 'public' = ANY(roles)
  LOOP
    EXECUTE format(
      'ALTER POLICY %I ON %I.%I TO authenticated',
      v_pol.policyname, v_pol.schemaname, v_pol.tablename
    );
  END LOOP;

  FOR v_fn IN
    SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'core'
      AND p.proname = ANY(v_rls_helpers)
  LOOP
    EXECUTE format(
      'REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon',
      v_fn.nspname, v_fn.proname, v_fn.args
    );
    EXECUTE format(
      'GRANT EXECUTE ON FUNCTION %I.%I(%s) TO authenticated, service_role',
      v_fn.nspname, v_fn.proname, v_fn.args
    );
  END LOOP;
END;
$$;

-- 8. Idempotency 선행 권한 가드 + PIN 레이트 리밋 + Dating verified 보호 (P2-04)
CREATE OR REPLACE FUNCTION core.update_booking_status_with_pass_idempotent(
  p_organization_id UUID,
  p_booking_id UUID,
  p_new_status core.schedule_status,
  p_consume_on_no_show BOOLEAN DEFAULT false,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_key TEXT;
  v_hash TEXT;
  v_begin JSONB;
  v_result JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied' USING ERRCODE = '42501';
  END IF;

  v_key := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  IF v_key IS NULL THEN
    RETURN core.update_booking_status_with_pass(
      p_organization_id, p_booking_id, p_new_status, p_consume_on_no_show
    );
  END IF;

  v_hash := core.idempotency_request_hash(
    p_organization_id::text || ':' || p_booking_id::text || ':' ||
    p_new_status::text || ':' || COALESCE(p_consume_on_no_show, false)::text
  );
  v_begin := core.begin_idempotency(p_organization_id, v_key, 'booking', v_hash);
  IF v_begin->>'outcome' = 'replay' THEN
    RETURN v_begin->'response';
  END IF;

  v_result := core.update_booking_status_with_pass(
    p_organization_id, p_booking_id, p_new_status, p_consume_on_no_show
  );
  PERFORM core.complete_idempotency(p_organization_id, v_key, v_result);
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION core.record_tuition_payment_idempotent(
  p_organization_id UUID,
  p_invoice_id UUID,
  p_amount NUMERIC,
  p_payment_method core.payment_method,
  p_paid_at DATE DEFAULT CURRENT_DATE,
  p_memo TEXT DEFAULT NULL,
  p_cash_receipt_issued BOOLEAN DEFAULT false,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_key TEXT;
  v_hash TEXT;
  v_begin JSONB;
  v_result JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied' USING ERRCODE = '42501';
  END IF;

  v_key := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  IF v_key IS NULL THEN
    RETURN core.record_tuition_payment(
      p_organization_id, p_invoice_id, p_amount, p_payment_method,
      p_paid_at, p_memo, p_cash_receipt_issued, p_idempotency_key
    );
  END IF;

  v_hash := core.idempotency_request_hash(
    core.tuition_payment_idempotency_canonical(
      p_organization_id,
      p_invoice_id,
      p_amount,
      p_payment_method,
      p_paid_at,
      p_memo,
      p_cash_receipt_issued
    )
  );
  v_begin := core.begin_idempotency(p_organization_id, v_key, 'payment', v_hash);
  IF v_begin->>'outcome' = 'replay' THEN
    RETURN v_begin->'response';
  END IF;

  v_result := core.record_tuition_payment(
    p_organization_id, p_invoice_id, p_amount, p_payment_method,
    p_paid_at, p_memo, p_cash_receipt_issued, p_idempotency_key
  );
  PERFORM core.complete_idempotency(p_organization_id, v_key, v_result);
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION core.toggle_check_in_by_pin(
  p_org_id UUID,
  p_pin TEXT,
  p_method core.check_in_method DEFAULT 'pin'::core.check_in_method
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_customer core.customers%ROWTYPE;
  v_session core.attendance_sessions%ROWTYPE;
  v_now TIMESTAMPTZ := now();
  v_today DATE;
  v_recent_failures INT := 0;
BEGIN
  IF p_org_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM core.organizations o WHERE o.id = p_org_id AND o.is_active = true
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'invalid_organization');
  END IF;

  IF NOT core.is_attendance_module_enabled(p_org_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'module_disabled');
  END IF;

  SELECT COUNT(*) INTO v_recent_failures
  FROM core.kiosk_pin_attempts a
  WHERE a.organization_id = p_org_id
    AND a.success = false
    AND a.attempted_at > v_now - INTERVAL '5 minutes';

  IF v_recent_failures >= 20 THEN
    RETURN jsonb_build_object('success', false, 'error', 'rate_limited', 'retry_after', 300);
  END IF;

  IF p_pin IS NULL OR length(trim(p_pin)) < 4 THEN
    INSERT INTO core.kiosk_pin_attempts (organization_id, success) VALUES (p_org_id, false);
    RETURN jsonb_build_object('success', false, 'error', 'invalid_pin');
  END IF;

  v_today := core.location_business_date(p_org_id, v_now);

  SELECT c.* INTO v_customer
  FROM core.customers c
  WHERE c.organization_id = p_org_id
    AND c.check_in_pin_hash IS NOT NULL
    AND c.check_in_pin_hash = core.hash_check_in_pin(p_org_id, c.id, trim(p_pin))
    AND c.status = 'active';

  IF NOT FOUND THEN
    INSERT INTO core.kiosk_pin_attempts (organization_id, success) VALUES (p_org_id, false);
    DELETE FROM core.kiosk_pin_attempts WHERE attempted_at < v_now - INTERVAL '1 hour';
    RETURN jsonb_build_object('success', false, 'error', 'invalid_pin');
  END IF;

  SELECT s.* INTO v_session
  FROM core.attendance_sessions s
  WHERE s.organization_id = p_org_id
    AND s.customer_id = v_customer.id
    AND s.session_date = v_today
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO core.attendance_sessions (
      organization_id, customer_id, session_date, check_in_at, check_in_method
    ) VALUES (
      p_org_id, v_customer.id, v_today, v_now, p_method
    )
    RETURNING * INTO v_session;

    RETURN jsonb_build_object(
      'success', true,
      'action', 'check_in',
      'customer_id', v_customer.id,
      'customer_name', v_customer.name,
      'at', v_now,
      'session_id', v_session.id
    );
  END IF;

  IF v_session.check_out_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'already_checked_out',
      'customer_name', v_customer.name
    );
  END IF;

  IF v_session.check_in_at IS NULL THEN
    UPDATE core.attendance_sessions
    SET check_in_at = v_now, check_in_method = p_method, updated_at = v_now
    WHERE id = v_session.id
    RETURNING * INTO v_session;

    RETURN jsonb_build_object(
      'success', true,
      'action', 'check_in',
      'customer_id', v_customer.id,
      'customer_name', v_customer.name,
      'at', v_now,
      'session_id', v_session.id
    );
  END IF;

  UPDATE core.attendance_sessions
  SET check_out_at = v_now, check_out_method = p_method, updated_at = v_now
  WHERE id = v_session.id
  RETURNING * INTO v_session;

  RETURN jsonb_build_object(
    'success', true,
    'action', 'check_out',
    'customer_id', v_customer.id,
    'customer_name', v_customer.name,
    'at', v_now,
    'session_id', v_session.id
  );
END;
$$;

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
  p_blocked_keywords TEXT[] DEFAULT '{}'::TEXT[]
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
  v_verify_status TEXT;
  v_app_id UUID;
  v_access_token TEXT;
  v_status TEXT;
  v_already_applied BOOLEAN := false;
BEGIN
  SELECT * INTO v_event FROM core.dating_events WHERE id = p_event_id AND organization_id = p_organization_id;
  IF NOT FOUND OR v_event.status != 'recruiting' THEN
    RETURN jsonb_build_object('success', false, 'error', 'EVENT_NOT_RECRUITING');
  END IF;

  SELECT id, is_blacklisted, verify_status
  INTO v_customer_id, v_is_blacklisted, v_verify_status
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

    -- 이미 검증 완료된 고객의 신원/서류 정보는 익명 재신청으로 덮어쓰지 않음
    IF COALESCE(v_verify_status, '') <> 'verified' THEN
      UPDATE core.dating_customers
      SET name = p_name,
          job_title = COALESCE(p_job_title, job_title),
          company_name = COALESCE(p_company_name, company_name),
          verify_doc_url = COALESCE(p_verify_doc_url, verify_doc_url),
          blocked_keywords = COALESCE(p_blocked_keywords, '{}')
      WHERE id = v_customer_id;
    END IF;
  ELSE
    INSERT INTO core.dating_customers (
      organization_id, name, gender, birth_year, phone, job_title, company_name, verify_doc_url, blocked_keywords
    ) VALUES (
      p_organization_id, p_name, p_gender, p_birth_year, p_phone, p_job_title, p_company_name, p_verify_doc_url, COALESCE(p_blocked_keywords, '{}')
    )
    RETURNING id, is_blacklisted INTO v_customer_id, v_is_blacklisted;
  END IF;

  IF COALESCE(v_verify_status, '') <> 'verified' THEN
    INSERT INTO core.dating_customer_contacts (organization_id, customer_id, contact_id)
    VALUES (p_organization_id, v_customer_id, p_contact_id)
    ON CONFLICT (customer_id) DO UPDATE SET contact_id = EXCLUDED.contact_id;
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
END;
$$;
