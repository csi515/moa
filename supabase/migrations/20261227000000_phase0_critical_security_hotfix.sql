-- ============================================================================
-- Phase 0: 긴급 보안 핫픽스 (Critical Security Hotfix)
-- 1. 미추적 파괴 함수 core.fn_admin_wipe_all_data() 영구 삭제 (P0-01)
-- 2. Vault 시크릿 노출 RPC core.get_nts_business_service_key() service_role 전용화 (P0-01)
-- 3. core.soft_delete_record() 인증/테넌트/역할 검증 강제 및 anon 회수 (P0-02)
-- 4. core.organization_members 직접 UPDATE RLS/트리거 권한 상승 봉쇄 (P0-03)
-- 5. public.* 21개 및 core.* 비공개 SECURITY DEFINER RPC anon/PUBLIC 회수 + search_path 고정 (P0-04)
-- 6. core/public/piano 스키마 기본 함수 권한에서 PUBLIC/anon 제거
-- ============================================================================

-- 1. P0-01: 미추적 전 테이블 삭제 함수 즉시 제거
DROP FUNCTION IF EXISTS core.fn_admin_wipe_all_data();

-- 2. P0-01: Vault 시크릿 반환 함수 권한 제한 (service_role 전용)
REVOKE ALL ON FUNCTION core.get_nts_business_service_key() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION core.get_nts_business_service_key() TO service_role;

-- 3. P0-02: core.soft_delete_record 인증·테넌트·역할 검증 강제
CREATE OR REPLACE FUNCTION core.soft_delete_record(
  p_table_name TEXT,
  p_record_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_org_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_record_id IS NULL THEN
    RAISE EXCEPTION 'Record ID is required' USING ERRCODE = '22023';
  END IF;

  IF p_table_name = 'customers' THEN
    SELECT organization_id INTO v_org_id
    FROM core.customers
    WHERE id = p_record_id AND deleted_at IS NULL
    FOR UPDATE;

    IF v_org_id IS NULL THEN
      RETURN;
    END IF;

    IF NOT core.is_org_staff_actor(v_org_id) THEN
      RAISE EXCEPTION 'Forbidden: organization staff privilege required' USING ERRCODE = '42501';
    END IF;

    UPDATE core.customers
    SET deleted_at = now()
    WHERE id = p_record_id AND deleted_at IS NULL;

  ELSIF p_table_name = 'organization_members' THEN
    SELECT organization_id INTO v_org_id
    FROM core.organization_members
    WHERE id = p_record_id AND deleted_at IS NULL
    FOR UPDATE;

    IF v_org_id IS NULL THEN
      RETURN;
    END IF;

    IF NOT core.is_org_owner_or_admin(v_org_id) THEN
      RAISE EXCEPTION 'Forbidden: organization owner or admin required' USING ERRCODE = '42501';
    END IF;

    UPDATE core.organization_members
    SET deleted_at = now(),
        is_active = false,
        token_version = COALESCE(token_version, 1) + 1
    WHERE id = p_record_id AND role <> 'owner' AND deleted_at IS NULL;

  ELSIF p_table_name = 'passes' THEN
    SELECT tenant_id INTO v_org_id
    FROM core.passes
    WHERE id = p_record_id AND deleted_at IS NULL
    FOR UPDATE;

    IF v_org_id IS NULL THEN
      RETURN;
    END IF;

    IF NOT core.is_org_staff_actor(v_org_id) THEN
      RAISE EXCEPTION 'Forbidden: organization staff privilege required' USING ERRCODE = '42501';
    END IF;

    UPDATE core.passes
    SET deleted_at = now()
    WHERE id = p_record_id AND deleted_at IS NULL;

  ELSE
    RAISE EXCEPTION 'table not allowed' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION core.soft_delete_record(TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.soft_delete_record(TEXT, UUID) TO authenticated, service_role;

-- 4. P0-03: organization_members 직접 UPDATE 권한 상승 봉쇄
DROP POLICY IF EXISTS organization_members_update ON core.organization_members;
CREATE POLICY organization_members_update ON core.organization_members
  FOR UPDATE TO authenticated
  USING (core.is_org_owner_or_admin(organization_id))
  WITH CHECK (core.is_org_owner_or_admin(organization_id));

CREATE OR REPLACE FUNCTION core.prevent_unauthorized_member_role_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, pg_temp
AS $$
DECLARE
  v_in_transfer TEXT;
BEGIN
  BEGIN
    v_in_transfer := current_setting('moa.transfer_ownership_in_progress', true);
  EXCEPTION WHEN OTHERS THEN
    v_in_transfer := 'false';
  END;

  -- 직접 클라이언트(PostgREST authenticated/anon) UPDATE에서 권한·역할·직급 컬럼 변조 차단
  IF current_user IN ('authenticated', 'anon') THEN
    IF (OLD.role IS DISTINCT FROM NEW.role) THEN
      RAISE EXCEPTION '역할(role)은 직접 수정할 수 없습니다. 전용 보안 RPC를 사용하세요.' USING ERRCODE = '42501';
    END IF;

    IF (OLD.organization_role_id IS DISTINCT FROM NEW.organization_role_id)
       OR (OLD.custom_role_id IS DISTINCT FROM NEW.custom_role_id)
       OR (OLD.feature_permissions IS DISTINCT FROM NEW.feature_permissions) THEN
      IF NOT core.is_org_owner(OLD.organization_id) THEN
        RAISE EXCEPTION '직급 및 기능 권한은 대표 사업자 또는 전용 보안 RPC를 통해서만 변경할 수 있습니다.' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  -- role, organization_role_id, custom_role_id가 변경되는 경우 (RPC 포함 공통 불변 가드)
  IF (OLD.role IS DISTINCT FROM NEW.role)
     OR (OLD.organization_role_id IS DISTINCT FROM NEW.organization_role_id)
     OR (OLD.custom_role_id IS DISTINCT FROM NEW.custom_role_id) THEN

    IF v_in_transfer IS DISTINCT FROM 'true' THEN
      IF OLD.role = 'owner' AND (NEW.role IS DISTINCT FROM 'owner' OR NEW.organization_role_id IS NOT NULL) THEN
        RAISE EXCEPTION '대표 사업자의 권한은 수정하거나 회수할 수 없습니다.' USING ERRCODE = '42501';
      END IF;
    END IF;

    NEW.token_version := COALESCE(OLD.token_version, 1) + 1;
  END IF;

  RETURN NEW;
END;
$$;

-- 5. P0-04: public.revoke_member_access search_path 고정 + public.* 21개 anon 회수
CREATE OR REPLACE FUNCTION public.revoke_member_access(p_member_id UUID)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = core, public, pg_temp
AS $$
  SELECT core.revoke_member_access(p_member_id);
$$;

DO $$
DECLARE
  v_rec RECORD;
  v_anon_core_whitelist TEXT[] := ARRAY[
    -- 익명 공개 퍼널 / 키오스크 / 초대 미리보기 전용 화이트리스트
    'find_organization_by_public_code',
    'get_public_organization_by_code',
    'search_public_organizations',
    'get_booked_consultation_slots',
    'get_public_dating_events',
    'submit_public_consultation',
    'submit_dating_application',
    'preview_guardian_link_token',
    'preview_staff_invite',
    'get_parent_invite_email_context',
    'get_dating_participant_board',
    'get_dating_match_results',
    'submit_dating_votes',
    'upsert_dating_memo',
    'toggle_check_in_by_pin',
    'is_check_in_pin_used_in_org',
    'list_bookable_schedules',
    'list_org_bookable_resources',
    'list_org_practice_rooms',
    'resolve_location_timezone',
    'is_attendance_module_enabled',
    -- Phase 1에서 {public} 정책을 {authenticated}로 전환하기 전까지 RLS 평가용 boolean 헬퍼 유지
    'has_any_org_role',
    'has_org_role',
    'has_permission',
    'has_valid_owner_token',
    'has_valid_staff_token',
    'is_known_permission',
    'is_my_customer',
    'is_my_student',
    'is_org_admin',
    'is_org_member',
    'is_org_owner',
    'is_org_owner_or_admin',
    'is_org_parent',
    'is_org_staff',
    'is_org_staff_actor',
    'is_student_org_admin',
    'is_student_owner',
    'get_my_parent_customer_id',
    'get_my_parent_id',
    'get_my_staff_id',
    'get_my_student_customer_id',
    'get_org_role',
    'org_rbac_scope_fail_closed',
    'parent_child_in_service',
    'parent_owns_customer',
    'parent_owns_student',
    'resolve_canonical_permission',
    'rls_staff_or_admin',
    'role_has_default_permission',
    'staff_can_access_event',
    'staff_owns_customer',
    'staff_owns_service',
    'member_has_feature_grant',
    'member_has_org_permission',
    'member_has_permission'
  ];
  v_service_only TEXT[] := ARRAY[
    'append_audit_log_internal',
    'check_rate_limit',
    'find_user_id_by_identity_email',
    'get_nts_business_service_key',
    'guardian_link_rate_guard',
    'handle_toss_unlink',
    'link_toss_customer_by_phone',
    'log_guardian_link_attempt',
    'sync_auth_providers_for_user',
    'user_identity_matches_email'
  ];
BEGIN
  -- A. public 스키마 내 모든 SECURITY DEFINER 함수는 anon/PUBLIC EXECUTE 회수 (모두 인증 필수 RPC)
  FOR v_rec IN
    SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
      AND p.prorettype <> 'trigger'::regtype
  LOOP
    EXECUTE format(
      'REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon',
      v_rec.nspname, v_rec.proname, v_rec.args
    );
    EXECUTE format(
      'GRANT EXECUTE ON FUNCTION %I.%I(%s) TO authenticated, service_role',
      v_rec.nspname, v_rec.proname, v_rec.args
    );
  END LOOP;

  -- B. core / piano 스키마: 화이트리스트 외 모든 non-trigger SECURITY DEFINER 함수의 PUBLIC/anon 회수
  FOR v_rec IN
    SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('core', 'piano')
      AND p.prosecdef = true
      AND p.prorettype <> 'trigger'::regtype
      AND NOT (p.proname = ANY(v_anon_core_whitelist))
  LOOP
    EXECUTE format(
      'REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon',
      v_rec.nspname, v_rec.proname, v_rec.args
    );
    IF v_rec.proname = ANY(v_service_only) THEN
      EXECUTE format(
        'REVOKE ALL ON FUNCTION %I.%I(%s) FROM authenticated',
        v_rec.nspname, v_rec.proname, v_rec.args
      );
      EXECUTE format(
        'GRANT EXECUTE ON FUNCTION %I.%I(%s) TO service_role',
        v_rec.nspname, v_rec.proname, v_rec.args
      );
    ELSE
      EXECUTE format(
        'GRANT EXECUTE ON FUNCTION %I.%I(%s) TO authenticated, service_role',
        v_rec.nspname, v_rec.proname, v_rec.args
      );
    END IF;
  END LOOP;
END;
$$;

-- 6. 향후 생성되는 함수에 자동으로 anon/PUBLIC EXECUTE가 부여되지 않도록 기본 권한 교정
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA core, public, piano
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon;
