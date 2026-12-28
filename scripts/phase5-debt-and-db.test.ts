import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TENANT_SCOPED_RESOURCES } from '@/providers/dataProvider';

function readText(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

function runTests() {
  // 1. 아키텍처 baseline stale 파일 0건 및 크기 축소 검증
  const baseline = JSON.parse(readText('scripts/architecture-import-baseline.json')) as Array<{
    file: string;
    spec: string;
    kind: string;
  }>;
  assert.ok(
    baseline.length <= 177,
    `architecture-import-baseline.json은 177건 이하로 유지되어야 합니다 (현재 ${baseline.length})`
  );
  const missingFiles = baseline.filter((row) => !fs.existsSync(path.resolve(process.cwd(), row.file)));
  assert.deepEqual(
    missingFiles,
    [],
    `architecture-import-baseline.json에 존재하지 않는 파일이 남아 있습니다: ${missingFiles.map((x) => x.file).join(', ')}`
  );

  // 2. 드롭된 EP_Apps 테이블 참조 제거 검증
  const droppedEpAppsTables = [
    'research_projects',
    'research_project_members',
    'research_project_deliverables',
    'research_project_gates',
    'anonymous_grievances',
    'patents',
  ] as const;
  for (const tbl of droppedEpAppsTables) {
    assert.equal(
      (TENANT_SCOPED_RESOURCES as readonly string[]).includes(tbl),
      false,
      `TENANT_SCOPED_RESOURCES에 이미 삭제된 테이블(${tbl})이 남아 있습니다`
    );
  }

  const coreTablesA = readText('src/lib/supabase/schemas/core.tables.a.types.ts');
  const coreTablesB = readText('src/lib/supabase/schemas/core.tables.b.types.ts');
  assert.ok(!coreTablesA.includes('anonymous_grievances: {'), 'core.tables.a.types.ts에 삭제된 테이블 타입 잔존');
  for (const tbl of ['patents', 'research_projects', 'research_project_members', 'research_project_deliverables', 'research_project_gates']) {
    assert.ok(!coreTablesB.includes(`${tbl}: {`), `core.tables.b.types.ts에 삭제된 테이블(${tbl}) 타입 잔존`);
  }

  const approvalActions = readText('src/capabilities/approval_workflow/ui/useApprovalInboxActions.ts');
  assert.ok(!approvalActions.includes("resource: 'research_projects'"), 'useApprovalInboxActions에 research_projects 무효화 잔존');

  // 3. P1-08 잔여 2건 원자적 RPC 전환 검증
  const parentAccountSvc = readText('src/core/parent/services/parentAccountService.ts');
  assert.ok(
    parentAccountSvc.includes("rpc('replace_org_parent_student_links'"),
    'syncAllParentStudentLinks는 replace_org_parent_student_links 원자 RPC를 호출해야 합니다'
  );
  assert.ok(
    !parentAccountSvc.includes(".from('parent_student_links')\n    .delete()"),
    'syncAllParentStudentLinks에 비원자적 delete가 남아 있습니다'
  );

  const approvalSvc = readText('src/capabilities/approval_workflow/services/approvalWorkflowService.ts');
  assert.ok(
    approvalSvc.includes("rpc('resubmit_approval_draft_atomic'"),
    'resubmitApprovalDraft는 resubmit_approval_draft_atomic 원자 RPC를 호출해야 합니다'
  );
  assert.ok(
    !approvalSvc.includes("from('approval_steps')\n    .delete()"),
    'resubmitApprovalDraft에 비원자적 approval_steps delete가 남아 있습니다'
  );

  // 4. Phase 5~6A 마이그레이션 및 읽기 전용 운영 감사 SQL, 래치 하향 검증
  const phase5Sql = readText('supabase/migrations/20261227020000_phase5_db_performance_and_advisors.sql');
  assert.ok(phase5Sql.includes('CREATE OR REPLACE FUNCTION core.replace_org_parent_student_links'));
  assert.ok(phase5Sql.includes('CREATE OR REPLACE FUNCTION core.resubmit_approval_draft_atomic'));
  assert.ok(phase5Sql.includes('ALTER EXTENSION btree_gist SET SCHEMA extensions'));
  assert.ok(phase5Sql.includes('REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated'));
  assert.ok(phase5Sql.includes('DROP INDEX IF EXISTS core.idx_activities_target'));
  assert.ok(phase5Sql.includes('(select auth.uid())'));

  const auditSql = readText('scripts/db-traffic-advisor-audit.sql');
  assert.ok(auditSql.includes('pg_stat_user_indexes') && !/\b(DROP|DELETE|UPDATE|ALTER)\s+(TABLE|INDEX|POLICY)\b/i.test(auditSql), 'db-traffic-advisor-audit.sql은 읽기 전용이어야 합니다');
  assert.ok(readText('scripts/check-database-types.mjs').includes('const MAX_MISSING_FUNCTIONS = 66'));
  assert.ok(readText('scripts/check-type-safety.mjs').includes('const MAX_ALLOWED_NEVER = 47'));

  console.log('phase5-debt-and-db tests passed!');
}

runTests();
