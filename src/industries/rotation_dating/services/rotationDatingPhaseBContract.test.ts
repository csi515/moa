import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../../..');
const readRel = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// 1. Phase B migrations exist & enforce 42501 + anon revoke
const phaseBMigrations: Array<[string, string[]]> = [
  ['supabase/migrations/20270102012152_dating_phase_b_schema_and_settings.sql', ['update_dating_org_settings', 'refund_status']],
  ['supabase/migrations/20270102012206_dating_phase_b_rpc_verify_and_blacklist.sql', ['set_dating_customer_verification', 'mark_dating_noshow_and_blacklist']],
  ['supabase/migrations/20270102012210_dating_phase_b_rpc_cancel_and_match_admin.sql', ['cancel_dating_application_atomic', 'waitlist_candidate']],
  ['supabase/migrations/20270102012215_dating_phase_b_rpc_match_results_admin.sql', ['list_dating_match_results_admin', 'mutual_match_count']],
  ['supabase/migrations/20270102012224_dating_phase_b_harden_process_app.sql', ['CUSTOMER_BLACKLISTED', 'already_checked_in']],
];

for (const [file, tokens] of phaseBMigrations) {
  const sql = readRel(file);
  for (const token of tokens) {
    assert.ok(sql.includes(token), `${file} missing ${token}`);
  }
  if (!file.includes('harden_process_app')) {
    assert.ok(sql.includes("ERRCODE = '42501'"), `${file} must guard with 42501`);
    assert.ok(sql.includes('FROM PUBLIC, anon'), `${file} must revoke from PUBLIC, anon`);
  }
}

// 2. Shared notice engine promotion
const eventNotice = readRel('src/capabilities/event_contest_hub/domain/eventNoticeAndAwardHelpers.ts');
assert.ok(eventNotice.includes("@/shared/notice/noticeTemplateEngine"));
assert.ok(eventNotice.includes('renderNoticeLines'));
assert.ok(eventNotice.includes('formatKoreanWonLabel'));

// 3. Service stays strictly typed with all Phase B RPC wrappers
const svc = readRel('src/industries/rotation_dating/services/rotationDatingService.ts');
assert.ok(!svc.includes('as unknown as'), 'rotationDatingService must not use as unknown as');
for (const fn of [
  'getDatingOrgSettings',
  'updateDatingOrgSettings',
  'setDatingCustomerVerification',
  'markDatingNoShowOrBlacklist',
  'cancelDatingApplication',
  'listDatingMatchResultsAdmin',
  'updateDatingEvent',
  'deleteDatingEvent',
  'updateDatingVenue',
  'deleteDatingVenue',
]) {
  assert.ok(svc.includes(fn), `rotationDatingService missing ${fn}`);
}

// 4. Shared capability reuse in UI
const hub = readRel('src/industries/rotation_dating/ui/RotationDatingHubView.tsx');
const appsTab = readRel('src/industries/rotation_dating/ui/DatingApplicationsTab.tsx');
assert.ok(hub.includes('evaluateAccessAttempt') || appsTab.includes('evaluateAccessAttempt'));
assert.ok(hub.includes('DatingMatchResultsPanel'));
const modals = readRel('src/industries/rotation_dating/ui/DatingApplicationModals.tsx');
assert.ok(modals.includes('renderEntryPassSvgDataUri'));
assert.ok(modals.includes('processTicketScan'));
assert.ok(modals.includes('useClipboard'));
assert.ok(!modals.includes('dangerouslySetInnerHTML'), 'Use safe SVG data URI instead of dangerouslySetInnerHTML');

console.log('rotationDatingPhaseBContract.test.ts: ok');
