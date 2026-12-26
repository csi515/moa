-- 슈퍼 어드민 가입자 전수 조회 및 사업장별 실제 사용 현황 관제 RPC
-- 보안 원칙: 모든 함수는 core.is_super_admin() 가드를 강제하며 authenticated 에게만 실행 권한 부여

-- 1. 기존 core.admin_list_tenants() 보강: 대표자 실제 이메일, 활성 기능, 최근 로그인/업무 활동일 포함
CREATE OR REPLACE FUNCTION core.admin_list_tenants()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, auth, public
AS $func$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT core.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super admin privilege required';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'name', o.name,
        'industry_type', o.industry_type,
        'slug', o.slug,
        'settings', COALESCE(o.settings, '{}'::jsonb),
        'is_active', o.is_active,
        'public_code', o.public_code,
        'active_capabilities', COALESCE(to_jsonb(o.active_capabilities), '[]'::jsonb),
        'created_at', o.created_at,
        'updated_at', o.updated_at,
        'staff_count', (
          SELECT COUNT(*)::int
          FROM core.staff s
          WHERE s.organization_id = o.id
        ),
        'customer_count', (
          SELECT COUNT(*)::int
          FROM core.customers c
          WHERE c.organization_id = o.id
        ),
        'owner_email_resolved', (
          SELECT COALESCE(u.email, p.email)
          FROM core.organization_members om
          LEFT JOIN auth.users u ON u.id = om.user_id
          LEFT JOIN core.profiles p ON p.id = om.user_id
          WHERE om.organization_id = o.id
            AND om.is_active = true
            AND om.role::text = 'owner'
          ORDER BY om.joined_at ASC
          LIMIT 1
        ),
        'last_sign_in_at', (
          SELECT MAX(u.last_sign_in_at)
          FROM core.organization_members om
          JOIN auth.users u ON u.id = om.user_id
          WHERE om.organization_id = o.id
            AND om.is_active = true
        ),
        'last_activity_at', NULLIF(
          GREATEST(
            COALESCE((SELECT MAX(c.created_at) FROM core.customers c WHERE c.organization_id = o.id), '-infinity'::timestamptz),
            COALESCE((SELECT MAX(sc.created_at) FROM core.schedules sc WHERE sc.organization_id = o.id), '-infinity'::timestamptz),
            COALESCE((SELECT MAX(pm.created_at) FROM core.payments pm WHERE pm.organization_id = o.id), '-infinity'::timestamptz),
            COALESCE((SELECT MAX(al.created_at) FROM core.audit_logs al WHERE al.organization_id = o.id), '-infinity'::timestamptz)
          ),
          '-infinity'::timestamptz
        )
      )
      ORDER BY o.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_result
  FROM core.organizations o;

  RETURN v_result;
END;
$func$;

GRANT EXECUTE ON FUNCTION core.admin_list_tenants() TO authenticated;
REVOKE EXECUTE ON FUNCTION core.admin_list_tenants() FROM anon, public;

-- 2. 전체 회원가입 계정 및 소속 사업장/역할/최근 로그인 조회 RPC
CREATE OR REPLACE FUNCTION core.admin_list_registered_users()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, auth, public
AS $func$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT core.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super admin privilege required';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'user_id', u.id,
        'email', COALESCE(u.email, p.email, ''),
        'full_name', COALESCE(
          p.full_name,
          u.raw_user_meta_data ->> 'full_name',
          u.raw_user_meta_data ->> 'name',
          ''
        ),
        'provider', COALESCE(u.raw_app_meta_data ->> 'provider', 'email'),
        'email_confirmed_at', u.email_confirmed_at,
        'created_at', u.created_at,
        'last_sign_in_at', u.last_sign_in_at,
        'memberships', COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'organization_id', o.id,
                'organization_name', o.name,
                'industry_type', o.industry_type,
                'public_code', o.public_code,
                'role', om.role::text,
                'is_active', om.is_active,
                'org_is_active', o.is_active,
                'joined_at', om.joined_at
              )
              ORDER BY om.joined_at DESC
            )
            FROM core.organization_members om
            JOIN core.organizations o ON o.id = om.organization_id
            WHERE om.user_id = u.id
          ),
          '[]'::jsonb
        )
      )
      ORDER BY COALESCE(u.last_sign_in_at, u.created_at) DESC
    ),
    '[]'::jsonb
  )
  INTO v_result
  FROM auth.users u
  LEFT JOIN core.profiles p ON p.id = u.id;

  RETURN v_result;
END;
$func$;

GRANT EXECUTE ON FUNCTION core.admin_list_registered_users() TO authenticated;
REVOKE EXECUTE ON FUNCTION core.admin_list_registered_users() FROM anon, public;

-- 3. 특정 사업장의 소속 계정·기능별 데이터 사용량·최근 감사 로그 상세 조회 RPC
CREATE OR REPLACE FUNCTION core.admin_get_tenant_detail(
  p_organization_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, auth, public
AS $func$
DECLARE
  v_members JSONB;
  v_usage JSONB;
  v_audit_logs JSONB;
BEGIN
  IF NOT core.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super admin privilege required';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'user_id', om.user_id,
        'email', COALESCE(u.email, p.email, ''),
        'full_name', COALESCE(
          p.full_name,
          u.raw_user_meta_data ->> 'full_name',
          u.raw_user_meta_data ->> 'name',
          ''
        ),
        'role', om.role::text,
        'is_active', om.is_active,
        'joined_at', om.joined_at,
        'last_sign_in_at', u.last_sign_in_at
      )
      ORDER BY om.joined_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_members
  FROM core.organization_members om
  LEFT JOIN core.profiles p ON p.id = om.user_id
  LEFT JOIN auth.users u ON u.id = om.user_id
  WHERE om.organization_id = p_organization_id;

  v_usage := jsonb_build_array(
    jsonb_build_object(
      'key', 'staff',
      'label', '직원/강사',
      'count', (SELECT COUNT(*)::int FROM core.staff WHERE organization_id = p_organization_id),
      'last_at', (SELECT MAX(created_at) FROM core.staff WHERE organization_id = p_organization_id)
    ),
    jsonb_build_object(
      'key', 'customers',
      'label', '고객/원생',
      'count', (SELECT COUNT(*)::int FROM core.customers WHERE organization_id = p_organization_id),
      'last_at', (SELECT MAX(created_at) FROM core.customers WHERE organization_id = p_organization_id)
    ),
    jsonb_build_object(
      'key', 'schedules',
      'label', '수업/일정',
      'count', (SELECT COUNT(*)::int FROM core.schedules WHERE organization_id = p_organization_id),
      'last_at', (SELECT MAX(created_at) FROM core.schedules WHERE organization_id = p_organization_id)
    ),
    jsonb_build_object(
      'key', 'payments',
      'label', '수납/결제',
      'count', (SELECT COUNT(*)::int FROM core.payments WHERE organization_id = p_organization_id),
      'last_at', (SELECT MAX(created_at) FROM core.payments WHERE organization_id = p_organization_id)
    ),
    jsonb_build_object(
      'key', 'reservations',
      'label', '예약',
      'count', (SELECT COUNT(*)::int FROM core.reservations WHERE organization_id = p_organization_id),
      'last_at', (SELECT MAX(created_at) FROM core.reservations WHERE organization_id = p_organization_id)
    ),
    jsonb_build_object(
      'key', 'attendance',
      'label', '출결 세션',
      'count', (SELECT COUNT(*)::int FROM core.attendance_sessions WHERE organization_id = p_organization_id),
      'last_at', (SELECT MAX(created_at) FROM core.attendance_sessions WHERE organization_id = p_organization_id)
    ),
    jsonb_build_object(
      'key', 'consultations',
      'label', '상담 기록',
      'count', (SELECT COUNT(*)::int FROM core.consultations WHERE organization_id = p_organization_id),
      'last_at', (SELECT MAX(created_at) FROM core.consultations WHERE organization_id = p_organization_id)
    )
  );

  SELECT COALESCE(
    jsonb_agg(row_obj),
    '[]'::jsonb
  )
  INTO v_audit_logs
  FROM (
    SELECT jsonb_build_object(
      'id', al.id,
      'action', al.action,
      'entity_type', al.entity_type,
      'actor_user_id', al.actor_user_id,
      'actor_email', COALESCE(u.email, p.email, ''),
      'created_at', al.created_at,
      'after_data', al.after_data
    ) AS row_obj
    FROM core.audit_logs al
    LEFT JOIN auth.users u ON u.id = al.actor_user_id
    LEFT JOIN core.profiles p ON p.id = al.actor_user_id
    WHERE al.organization_id = p_organization_id
    ORDER BY al.created_at DESC
    LIMIT 20
  ) sub;

  RETURN jsonb_build_object(
    'organization_id', p_organization_id,
    'members', v_members,
    'usage', v_usage,
    'recent_audit_logs', v_audit_logs
  );
END;
$func$;

GRANT EXECUTE ON FUNCTION core.admin_get_tenant_detail(UUID) TO authenticated;
REVOKE EXECUTE ON FUNCTION core.admin_get_tenant_detail(UUID) FROM anon, public;
