import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../../..');

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

// 1. 4-split staff RLS & anon revoke
const rlsSql = readRel('supabase/migrations/20270102000430_dating_phase_a_rls_and_grants.sql');
for (const tbl of [
  'dating_venues',
  'dating_customers',
  'dating_customer_contacts',
  'dating_events',
  'dating_applications',
  'dating_rotations',
]) {
  assert.ok(rlsSql.includes(`'${tbl}'`), `RLS migration should cover ${tbl}`);
}
assert.ok(rlsSql.includes('core.is_org_staff_actor(organization_id)'));
assert.ok(rlsSql.includes('FOR SELECT TO authenticated'));
assert.ok(rlsSql.includes('FOR INSERT TO authenticated'));
assert.ok(rlsSql.includes('FOR UPDATE TO authenticated'));
assert.ok(rlsSql.includes('FOR DELETE TO authenticated'));
assert.ok(rlsSql.includes('REVOKE ALL ON TABLE core.%I FROM anon'));
assert.ok(rlsSql.includes('REVOKE ALL ON TABLE core.dating_votes FROM anon'));
assert.ok(rlsSql.includes('REVOKE ALL ON TABLE core.dating_memos FROM anon'));

// 2. Minimal Realtime projection excludes sensitive columns
const rtSql = readRel('supabase/migrations/20270102000437_dating_phase_a_realtime_live_states.sql');
const createTableBlock = rtSql.slice(
  rtSql.indexOf('CREATE TABLE IF NOT EXISTS core.dating_event_live_states'),
  rtSql.indexOf('CREATE INDEX')
);
assert.ok(createTableBlock.includes('event_id'));
assert.ok(createTableBlock.includes('status'));
assert.ok(createTableBlock.includes('current_round'));
assert.ok(createTableBlock.includes('round_ends_at'));
assert.ok(!createTableBlock.includes('bank_info'), 'Realtime table must exclude bank_info');
assert.ok(!createTableBlock.includes('price'), 'Realtime table must exclude price');
assert.ok(!createTableBlock.includes('title'), 'Realtime table must exclude title');
assert.ok(rtSql.includes('ALTER PUBLICATION supabase_realtime ADD TABLE core.dating_event_live_states'));
assert.ok(!rtSql.includes('ADD TABLE core.dating_events'));

// 3. Private Storage bucket & append-only purge audit log
const storageSql = readRel('supabase/migrations/20270102000444_dating_phase_a_storage_and_purge.sql');
assert.ok(storageSql.includes("'dating-verify-docs'"));
assert.ok(storageSql.includes('false'));
assert.ok(storageSql.includes("^[0-9a-f-]{36}$"));
assert.ok(storageSql.includes('CREATE TABLE IF NOT EXISTS core.dating_doc_purge_logs'));
assert.ok(storageSql.includes('REVOKE TRUNCATE, REFERENCES, TRIGGER, UPDATE, DELETE ON TABLE core.dating_doc_purge_logs FROM authenticated'));

// 4. Purge RPC security guards
const rpcSql = readRel('supabase/migrations/20270102000456_dating_phase_a_purge_rpcs.sql');
for (const fnName of ['list_expired_dating_verify_docs', 'record_dating_verify_doc_purge']) {
  assert.ok(rpcSql.includes(`core.${fnName}`));
  assert.ok(rpcSql.includes(`REVOKE ALL ON FUNCTION core.${fnName}`));
}
assert.ok(rpcSql.includes("ERRCODE = '42501'"));
assert.ok(rpcSql.includes('SET search_path = core, public, auth'));

// 5. Typed service without untyped cast wrapper
const svcCode = readRel('src/industries/rotation_dating/services/rotationDatingService.ts');
assert.ok(!svcCode.includes('as unknown as'), 'rotationDatingService must not use untyped cast wrappers');
assert.ok(svcCode.includes('listDatingRotations'));
assert.ok(svcCode.includes('createVerifyDocSignedUrl'));
assert.ok(svcCode.includes('listExpiredDatingVerifyDocs'));
assert.ok(svcCode.includes('purgeExpiredDatingVerifyDoc'));

// 6. Nav guard strictly scoped to rotation_dating preset
const navCode = readRel('src/app/industry/genericIndustryNav.tsx');
assert.ok(navCode.includes("presetId === 'rotation_dating' || presetId === 'rotation-dating'"));
assert.ok(!navCode.includes("enabledCaps.includes('booking') && enabledCaps.includes('waitlist_queue')"));

console.log('rotationDatingPhaseAContract.test.ts: ok');
