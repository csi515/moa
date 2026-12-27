import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CAPABILITY_IDS } from '@/capabilities';
import { buildGenericNavSections } from '@/app/industry/genericIndustryNav';
import { createGenericDefaultViewMap } from '@/app/industry/genericDefaultViewMap';
import { TAB_METADATA } from '@/app/industry/genericIndustryTabs';

function runTests() {
  const enabledAll = [...CAPABILITY_IDS];
  const sections = buildGenericNavSections(enabledAll, '고객');
  const viewMap = createGenericDefaultViewMap({
    onNavigate: () => {},
    enabledCaps: enabledAll,
  });

  // 1. Generic 네비게이션에서 생성되는 모든 탭은 실제 ViewMap 렌더러를 가져야 한다.
  for (const section of sections) {
    for (const item of section.items) {
      assert.equal(
        typeof viewMap[item.tab],
        'function',
        `Generic nav tab "${item.tab}" (${item.label}) must map to a concrete view in createGenericDefaultViewMap`
      );
    }
  }

  // 2. 실구현된 확장 탭들이 tier1_ready 및 뷰맵 연결 상태인지 검증
  for (const tab of [
    'rentals',
    'maintenance',
    'instructors',
    'shifts',
    'shuttle-routes',
    'shuttle-roster',
    'volunteer-manage',
    'meal-survey-manage',
  ]) {
    assert.equal(TAB_METADATA[tab]?.tier, 'tier1_ready', `Tab "${tab}" should be tier1_ready`);
    assert.equal(typeof viewMap[tab], 'function', `Tab "${tab}" must exist in genericDefaultViewMap`);
  }

  // 3. LoyaltyStampView & ParentInviteShareModal 데모·목 데이터 잔존 차단
  const loyaltySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/capabilities/loyalty_stamp/components/LoyaltyStampView.tsx'),
    'utf8'
  );
  for (const forbidden of ['demo-org', 'cust-demo-', 'att-mock-', 'sale-mock-']) {
    assert.ok(!loyaltySrc.includes(forbidden), `LoyaltyStampView must not contain "${forbidden}"`);
  }

  const inviteModalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/capabilities/roster/components/ParentInviteShareModal.tsx'),
    'utf8'
  );
  assert.ok(!inviteModalSrc.includes('demo-org'), 'ParentInviteShareModal must not use demo-org fallback');
  assert.ok(!inviteModalSrc.includes('demo_'), 'ParentInviteShareModal must not fabricate demo_ tokens');

  // 4. 미사용 Placeholder 파일 삭제 확인
  assert.equal(
    fs.existsSync(path.resolve(process.cwd(), 'src/industries/bath/components/BathPlaceholderView.tsx')),
    false,
    'BathPlaceholderView.tsx must remain removed'
  );
  assert.equal(
    fs.existsSync(path.resolve(process.cwd(), 'src/industries/retail/components/RetailPlaceholderView.tsx')),
    false,
    'RetailPlaceholderView.tsx must remain removed'
  );

  // 5. Bath viewMap 확장 Capability 연결 확인
  const bathViewMapSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/industries/bath/viewMap.tsx'),
    'utf8'
  );
  for (const bathTab of ["'seat-rooms'", 'ledger', 'closing', 'rentals', 'maintenance', "'lost-found'", 'wallets']) {
    assert.ok(bathViewMapSrc.includes(bathTab), `BATH_VIEW_MAP must map ${bathTab}`);
  }

  console.log('phase3-vertical-parity tests passed!');
}

runTests();
