/**
 * Phase 0 & Phase 1 보안 핫픽스 · RLS · RBAC 단일화 불변성 검증 테스트
 * 실행: npm run test:phase0-1-security
 *
 * - 정적 계약: Phase 0 / Phase 1 마이그레이션이 치명적 취약점(fn_admin_wipe_all_data 삭제,
 *   soft_delete_record 검증, organization_members 권한 상승 차단, anon 회수, RBAC 단일화)을
 *   정확히 구현하는지 확인.
 * - 라이브 DB(선택): SUPABASE_URL + SUPABASE_ANON_KEY(+ SERVICE_ROLE_KEY)가 있으면
 *   실제 anon RPC 차단 여부를 추가로 검증.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const phase0Sql = readFileSync(
  join(root, 'supabase/migrations/20261227000000_phase0_critical_security_hotfix.sql'),
  'utf8'
);
const phase1Sql = readFileSync(
  join(root, 'supabase/migrations/20261227010000_phase1_rls_and_rbac_unification.sql'),
  'utf8'
);

// 1. Phase 0 계약 검증
assert.match(phase0Sql, /DROP FUNCTION IF EXISTS core\.fn_admin_wipe_all_data\(\);/);
assert.match(
  phase0Sql,
  /REVOKE ALL ON FUNCTION core\.get_nts_business_service_key\(\) FROM PUBLIC, anon, authenticated;/
);
assert.match(
  phase0Sql,
  /CREATE OR REPLACE FUNCTION core\.soft_delete_record[\s\S]*?v_uid IS NULL[\s\S]*?is_org_staff_actor\(v_org_id\)[\s\S]*?is_org_owner_or_admin\(v_org_id\)/
);
assert.match(
  phase0Sql,
  /REVOKE ALL ON FUNCTION core\.soft_delete_record\(TEXT, UUID\) FROM PUBLIC, anon;/
);
assert.match(
  phase0Sql,
  /CREATE POLICY organization_members_update ON core\.organization_members[\s\S]*?core\.is_org_owner_or_admin\(organization_id\)/
);
assert.doesNotMatch(
  phase0Sql.match(/CREATE POLICY organization_members_update ON core\.organization_members[\s\S]*?;/)?.[0] ?? '',
  /roles:assign|members:manage/,
  'organization_members_update RLS는 더 이상 위임 관리자에게 직접 PATCH를 허용하지 않아야 함'
);
assert.match(
  phase0Sql,
  /CREATE OR REPLACE FUNCTION public\.revoke_member_access\(p_member_id UUID\)[\s\S]*?SET search_path = core, public, pg_temp/
);
assert.match(
  phase0Sql,
  /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA core, public, piano\s+REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon;/
);

// 2. Phase 1 계약 검증
assert.match(phase1Sql, /CREATE TABLE IF NOT EXISTS core\.kiosk_pin_attempts/);
assert.match(phase1Sql, /REVOKE ALL ON core\.kiosk_pin_attempts FROM PUBLIC, anon, authenticated;/);
assert.match(phase1Sql, /REVOKE ALL ON core\.guardian_link_attempts FROM PUBLIC, anon, authenticated;/);
assert.match(phase1Sql, /REVOKE ALL ON core\.security_profile_email_snapshot FROM PUBLIC, anon, authenticated;/);

// deleted_at IS NULL 일관 강제
assert.match(phase1Sql, /CREATE OR REPLACE FUNCTION core\.has_any_org_role[\s\S]*?deleted_at IS NULL/);
assert.match(phase1Sql, /CREATE OR REPLACE FUNCTION core\.is_org_member[\s\S]*?deleted_at IS NULL/);

// RBAC 단일화: feature_permissions + permission_key_aliases 양방향 + sales.read/reports.read 기본 허용 제거
assert.match(phase1Sql, /CREATE OR REPLACE FUNCTION core\.member_has_org_permission[\s\S]*?m\.feature_permissions[\s\S]*?core\.permission_key_aliases/);
const defaultPermBody =
  phase1Sql.match(/CREATE OR REPLACE FUNCTION core\.role_has_default_permission[\s\S]*?\$\$[\s\S]*?\$\$/)?.[0] ?? '';
assert.ok(defaultPermBody, 'role_has_default_permission 본문이 존재해야 함');
assert.doesNotMatch(
  defaultPermBody,
  /'sales\.read'|'reports\.read'/,
  '일반 staff/instructor 기본 역할 권한에서 sales.read / reports.read 자동 허용을 제거해야 함'
);

// 다중 사업장 LIMIT 1 버그 차단: target_member_id 기준 v_tenant_id 먼저 조회
assert.match(
  phase1Sql,
  /CREATE OR REPLACE FUNCTION core\.assign_or_revoke_member_role[\s\S]*?WHERE id = p_target_member_id[\s\S]*?WHERE m\.organization_id = v_tenant_id/
);
assert.match(
  phase1Sql,
  /CREATE OR REPLACE FUNCTION core\.transfer_organization_ownership[\s\S]*?WHERE id = p_new_owner_member_id[\s\S]*?WHERE m\.organization_id = v_tenant_id/
);

// 비활성 멤버 RLS 교체 및 {public} -> {authenticated} 전환
assert.match(phase1Sql, /CREATE POLICY financial_ledgers_select ON core\.financial_ledgers\s+FOR SELECT TO authenticated\s+USING \(core\.is_org_staff_actor\(organization_id\)\)/);
assert.match(phase1Sql, /DROP POLICY IF EXISTS passes_member_all ON core\.passes/);
assert.match(phase1Sql, /CREATE POLICY dating_applications_erp_all ON core\.dating_applications[\s\S]*?core\.is_org_staff_actor/);
assert.match(phase1Sql, /ALTER POLICY %I ON %I\.%I TO authenticated/);

// Idempotency / PIN rate-limit / Dating verified 보호
assert.match(
  phase1Sql,
  /CREATE OR REPLACE FUNCTION core\.update_booking_status_with_pass_idempotent[\s\S]*?core\.is_org_staff_actor\(p_organization_id\)[\s\S]*?core\.begin_idempotency/
);
assert.match(
  phase1Sql,
  /CREATE OR REPLACE FUNCTION core\.record_tuition_payment_idempotent[\s\S]*?core\.is_org_staff_actor\(p_organization_id\)[\s\S]*?core\.begin_idempotency/
);
assert.match(phase1Sql, /CREATE OR REPLACE FUNCTION core\.toggle_check_in_by_pin[\s\S]*?kiosk_pin_attempts[\s\S]*?rate_limited/);
assert.match(phase1Sql, /CREATE OR REPLACE FUNCTION core\.submit_dating_application[\s\S]*?v_verify_status[\s\S]*?<> 'verified'/);

async function checkLiveAnonLockdown() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey || url.includes('mock-supabase')) {
    console.log('[phase0-1-security] static contracts ok (live DB env unset -> anon HTTP probe skipped)');
    return;
  }

  const anonClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: 'core' },
  });

  const wipeRes = await anonClient.rpc('fn_admin_wipe_all_data');
  assert.ok(wipeRes.error, 'anon은 fn_admin_wipe_all_data를 호출할 수 없어야 함');

  const keyRes = await anonClient.rpc('get_nts_business_service_key');
  assert.ok(keyRes.error, 'anon은 get_nts_business_service_key를 호출할 수 없어야 함');

  const softDelRes = await anonClient.rpc('soft_delete_record', {
    p_table_name: 'customers',
    p_record_id: '00000000-0000-0000-0000-000000000000',
  });
  assert.ok(softDelRes.error, 'anon은 soft_delete_record를 호출할 수 없어야 함');

  console.log('[phase0-1-security] static + live anon lockdown assertions passed');
}

void checkLiveAnonLockdown();
