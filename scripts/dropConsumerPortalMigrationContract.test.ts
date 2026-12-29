/**
 * 소비자(학부모·수강생) 포털 DB 정리 마이그레이션 계약 (정적).
 * 실행: npm run test:drop-consumer-portal-migration-contract
 * - 재실행 안전(IF EXISTS), CASCADE 금지, 자식→부모 삭제 순서
 * - 공개 상담(core.customer_join_requests / submit_public_consultation) 및 직원 보호자 명부(core.parent_student_links) 테이블 보존
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const migDir = join(root, 'supabase/migrations');
const file = '20261229000000_drop_consumer_portal_objects.sql';
const sql = readFileSync(join(migDir, file), 'utf8');
const code = sql
  .split('\n')
  .filter((l) => !l.trim().startsWith('--'))
  .join('\n');

const drops = code.match(/^\s*DROP\s+(TABLE|FUNCTION|POLICY|TRIGGER)\b.*$/gim) ?? [];
assert.ok(drops.length >= 60, `expected >= 60 drops, got ${drops.length}`);
for (const d of drops) {
  assert.match(d, /IF EXISTS/i, `re-runnable: ${d.trim()}`);
  assert.doesNotMatch(d, /CASCADE/i, `no CASCADE: ${d.trim()}`);
}

const droppedTables = [...code.matchAll(/DROP TABLE IF EXISTS core\.(\w+);/gi)].map((m) => m[1]);
const expectedDroppedTables = [
  'academy_data_sharing_consents',
  'guardian_enrollment_requests',
  'guardian_link_attempts',
  'guardian_link_tokens',
  'parent_invitations',
  'org_parent_profiles',
  'parent_student_guardians',
  'parents',
];

assert.equal(droppedTables.length, expectedDroppedTables.length, droppedTables.join(','));
for (const t of expectedDroppedTables) {
  assert.ok(droppedTables.includes(t), `${t} must be dropped`);
}

// 유지 대상 테이블 및 공개 상담·직원 보호자 동기화 RPC는 DROP 대상에 들어가선 안 된다
assert.doesNotMatch(
  code,
  /DROP TABLE IF EXISTS core\.(customer_join_requests|parent_student_links|customers|students|student_enrollments)\b/i,
  'retained core tables must not be dropped'
);
assert.doesNotMatch(
  code,
  /DROP FUNCTION IF EXISTS core\.(submit_public_consultation|approve_customer_join_request|reject_customer_join_request|replace_org_parent_student_links|is_my_customer|check_rate_limit|delete_my_account|get_push_tokens_for_customer)\b/i,
  'retained RPCs must not be dropped'
);

// 자식 테이블이 부모 테이블(parents)보다 먼저 삭제
const idx = (t: string) => droppedTables.indexOf(t);
for (const child of [
  'academy_data_sharing_consents',
  'guardian_enrollment_requests',
  'guardian_link_attempts',
  'guardian_link_tokens',
  'parent_invitations',
  'org_parent_profiles',
  'parent_student_guardians',
]) {
  assert.ok(idx(child) < idx('parents'), `${child} must be dropped before parents`);
}

// 유지 테이블을 참조하는 모든 DROP POLICY 뒤에는 CASCADE 없이 부모 함수/테이블 DROP이 안전해야 함
assert.ok(
  code.includes('CREATE POLICY students_org_admin_select ON core.students'),
  'students_org_admin_select replacement policy must exist'
);

// 이후 마이그레이션에서 삭제된 소비자 포털 테이블을 재생성하지 않아야 한다
for (const f of readdirSync(migDir).filter((n) => n > file && n.endsWith('.sql'))) {
  const afterSql = readFileSync(join(migDir, f), 'utf8');
  for (const t of expectedDroppedTables) {
    assert.doesNotMatch(
      afterSql,
      new RegExp(`CREATE TABLE[^;]*core\\.${t}\\b`, 'i'),
      `${f} recreates consumer table ${t}`
    );
  }
}

console.log('dropConsumerPortalMigrationContract.test.ts: ok');
