import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../../..');
const readRel = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// 1. Phase C migrations exist & enforce 42501, quota-before-voucher order, double-deduction guard, and anon revoke
const schemaSql = readRel('supabase/migrations/20270102022234_dating_phase_c_schema.sql');
for (const col of ['fee_paid_manual', 'discount_amount', 'voucher_deducted_at', 'ledger_income_id', 'pnl_closed_at', 'pnl_snapshot', 'nps_campaign_id']) {
  assert.ok(schemaSql.includes(col), `schema missing ${col}`);
}

const confirmSql = readRel('supabase/migrations/20270102022245_dating_phase_c_rpc_confirm_with_finance.sql');
assert.ok(confirmSql.includes("ERRCODE = '42501'"));
assert.ok(confirmSql.includes('FROM PUBLIC, anon'));
assert.ok(confirmSql.includes('VOUCHER_ALREADY_DEDUCTED'));
assert.ok(
  confirmSql.indexOf('GENDER_QUOTA_FULL') < confirmSql.indexOf('UPDATE core.passes'),
  'Quota check must run before voucher deduction so waitlisted applicants never lose a pass'
);

const pnlSql = readRel('supabase/migrations/20270102022253_dating_phase_c_rpc_expense_and_close_pnl.sql');
assert.ok(pnlSql.includes('record_dating_event_expense'));
assert.ok(pnlSql.includes('close_dating_event_pnl_atomic'));
assert.ok(pnlSql.includes('PNL_ALREADY_CLOSED'));
assert.ok(pnlSql.includes("ERRCODE = '42501'"));

const npsSql = readRel('supabase/migrations/20270102022303_dating_phase_c_rpc_nps_and_voucher_order.sql');
assert.ok(npsSql.includes('ensure_dating_event_nps_campaign'));
assert.ok(npsSql.includes('FROM PUBLIC, anon'));

const ptsSql = readRel('supabase/migrations/20270102022309_dating_phase_c_rpc_points_policy.sql');
assert.ok(ptsSql.includes('update_org_points_policy_settings'));
assert.ok(ptsSql.includes("ERRCODE = '42501'"));

// 2. Shared promotions wired into original modules
const eventHelpers = readRel('src/capabilities/event_contest_hub/data/eventContestHelpers.ts');
assert.ok(eventHelpers.includes("@/shared/billing/feePaymentState"));
const retailPoints = readRel('src/industries/retail/points/pointsSettings.ts');
assert.ok(retailPoints.includes("@/shared/loyalty/pointsPolicySettings"));

// 3. rotation_dating reuses promoted helpers & NPS engine without double casts
const finSvc = readRel('src/industries/rotation_dating/services/rotationDatingFinanceService.ts');
assert.ok(!finSvc.includes('as unknown as'));
assert.ok(finSvc.includes('readPointsPolicySettings'));
assert.ok(finSvc.includes('calculateNpsSummary'));

const hub = readRel('src/industries/rotation_dating/ui/RotationDatingHubView.tsx');
const appsTab = readRel('src/industries/rotation_dating/ui/DatingApplicationsTab.tsx');
const eventsTab = readRel('src/industries/rotation_dating/ui/DatingEventsTab.tsx');
assert.ok(hub.includes('resolveFeePaymentState') || appsTab.includes('resolveFeePaymentState'));
assert.ok(hub.includes('DatingFinanceAndNpsPanel') || eventsTab.includes('DatingFinanceAndNpsPanel'));
assert.ok(hub.includes('ConfirmWithFinanceModal'));

console.log('rotationDatingPhaseCContract.test.ts: ok');
