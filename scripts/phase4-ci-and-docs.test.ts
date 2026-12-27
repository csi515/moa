import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { CAPABILITY_IDS } from '@/capabilities';
import { INDUSTRY_PRESETS, PRESET_ALIASES } from '@/app/presets/presetRegistry';

function readText(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

function runTests() {
  const presetCount = Object.keys(INDUSTRY_PRESETS).length;
  const aliasCount = Object.keys(PRESET_ALIASES).length;
  const capCount = CAPABILITY_IDS.length;

  // 1. 문서 수치 vs 코드 실측 SSOT 일치성
  const readme = readText('README.md');
  assert.ok(readme.includes(`${presetCount}개 등록 프리셋`), `README must reflect ${presetCount} presets`);
  assert.ok(!readme.includes('54개 등록 프리셋'), 'README must not keep stale 54 preset count');

  const ciGuide = readText('docs/testing/VERIFICATION_AND_CI_GUIDE.md');
  assert.ok(ciGuide.includes(`${presetCount}개 등록 프리셋`), `CI guide must reflect ${presetCount} presets`);
  assert.ok(ciGuide.includes(`${aliasCount}개 별칭`), `CI guide must reflect ${aliasCount} aliases`);
  assert.ok(ciGuide.includes('AUDIT_REQUIRE_LIVE=1'), 'CI guide must document strict audit gate');

  const docIndex = readText('docs/DOCUMENTATION_INDEX.md');
  assert.ok(docIndex.includes(`${capCount}개 등록 Capability`), `DOC INDEX must reflect ${capCount} capabilities`);
  assert.ok(!docIndex.includes('231개 테이블'), 'DOC INDEX must not keep stale 231 table count');

  const scopeDoc = readText('docs/PRODUCT_SCOPE.md');
  assert.ok(
    !scopeDoc.includes('누락된 **3개 테이블**(`staff_leave_balances`, `staff_leave_requests`, `shuttle_ride_requests`)'),
    'PRODUCT_SCOPE must not claim shuttle_ride_requests is missing'
  );

  const catalogDoc = readText('docs/capabilities/CAPABILITY_CATALOG.md');
  assert.ok(
    !catalogDoc.includes('`shuttle_ride_requests` 미생성'),
    'CAPABILITY_CATALOG must not contradict itself on shuttle_ride_requests'
  );

  // 2. CI workflow strict DB audit 환경변수 강제 검증
  const workflow = readText('.github/workflows/ci-cd.yml');
  assert.ok(
    workflow.includes("AUDIT_REQUIRE_LIVE: '1'"),
    'ci-cd.yml security-db must enforce AUDIT_REQUIRE_LIVE=1'
  );

  // 3. 감사 스크립트들이 AUDIT_REQUIRE_LIVE=1 에서 env 부재 시 비정상 종료(exit != 0)하는지 검증
  for (const scriptPath of [
    'scripts/rls-org-isolation-audit.ts',
    'scripts/rls-membership-escalation-audit.ts',
    'scripts/auth-providers-hijack-audit.ts',
  ]) {
    let failedAsExpected = false;
    try {
      execFileSync(process.execPath, ['--import', 'tsx', scriptPath], {
        env: {
          ...process.env,
          AUDIT_REQUIRE_LIVE: '1',
          SUPABASE_URL: '',
          VITE_SUPABASE_URL: '',
          SUPABASE_ANON_KEY: '',
          VITE_SUPABASE_ANON_KEY: '',
          RLS_AUDIT_ORG_A_ID: '',
          RLS_AUDIT_ORG_B_ID: '',
          RLS_AUDIT_STAFF_A_JWT: '',
          RLS_AUDIT_OWNER_A_JWT: '',
          RLS_AUDIT_PARENT_JWT: '',
          RLS_AUDIT_ATTACKER_JWT: '',
          AUTH_HIJACK_USER_B_JWT: '',
          AUTH_HIJACK_PROVIDER_USER_ID: '',
        },
        stdio: 'pipe',
      });
    } catch {
      failedAsExpected = true;
    }
    assert.equal(
      failedAsExpected,
      true,
      `${scriptPath} must fail loudly when AUDIT_REQUIRE_LIVE=1 and required env vars are missing`
    );
  }

  console.log('phase4-ci-and-docs tests passed!');
}

runTests();
