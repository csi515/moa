import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../../..');
const readRel = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// 1. Public route registered in App.tsx (Option 1-B: no separate customer PWA repo)
const appTsx = readRel('src/App.tsx');
assert.ok(appTsx.includes('path="/c/:code/dating"'));
assert.ok(appTsx.includes('PublicDatingPage'));

// 2. Phase D migrations enforce privacy & token validation
const boardSql = readRel('supabase/migrations/20270102025328_dating_phase_d_harden_board_and_votes.sql');
assert.ok(boardSql.includes('INVALID_TOKEN'));
assert.ok(boardSql.includes('NOT_CONFIRMED'));
assert.ok(boardSql.includes('INVALID_TARGET'));
assert.ok(boardSql.includes('MAX_3_VOTES'));
assert.ok(boardSql.includes('tc.gender <> v_customer.gender'));
assert.ok(!boardSql.slice(boardSql.indexOf('v_candidates'), boardSql.indexOf('v_my_votes')).includes('phone'));

const liveSql = readRel('supabase/migrations/20270102025334_dating_phase_d_rpc_live_state_public.sql');
assert.ok(liveSql.includes('core.dating_event_live_states'));
assert.ok(!liveSql.includes('bank_info'));
assert.ok(!liveSql.includes('price'));
assert.ok(liveSql.includes('GRANT EXECUTE ON FUNCTION core.get_dating_event_live_state_public(text) TO anon, authenticated'));

// 3. Public service uses broadcast channel without sensitive data & avoids double casts
const pubSvc = readRel('src/industries/rotation_dating/services/publicDatingService.ts');
assert.ok(!pubSvc.includes('as unknown as'));
assert.ok(pubSvc.includes('broadcastDatingLiveState'));
assert.ok(pubSvc.includes('get_dating_event_live_state_public'));

// 4. Mobile 44px touch target hygiene on public pages
const pubPage = readRel('src/pages/public/PublicDatingPage.tsx');
assert.ok(pubPage.includes('min-h-[44px]'));
assert.ok(pubPage.includes('ALREADY_APPLIED'));
assert.ok(pubPage.includes('BLACKLISTED_CUSTOMER'));

const boardUi = readRel('src/industries/rotation_dating/ui/PublicDatingParticipantBoard.tsx');
assert.ok(boardUi.includes('min-h-[44px]'));
assert.ok(boardUi.includes('getDatingLiveChannelName'));
assert.ok(boardUi.includes('matches.revealed'));
assert.ok(boardUi.includes('가리고 올려주세요'));
assert.ok(pubPage.includes('가리고 올려주세요'));

// 5. Safe direct upload Edge Function contract (no anon bucket write, strict MIME/size/path guards)
const fnCode = readRel('supabase/functions/dating-verify-doc-upload-url/index.ts');
const sharedFileVal = readRel('supabase/functions/_shared/fileValidation.ts');
assert.ok(fnCode.includes('createSignedUploadUrl'));
assert.ok(fnCode.includes('SAFE_PATH_RE'));
assert.ok(fnCode.includes('UPLOAD_ALLOWED_STATUSES'));
assert.ok(fnCode.includes('MAX_FILE_BYTES'));
assert.ok(fnCode.includes('UPLOAD_OBJECT_NOT_FOUND'));
assert.ok(sharedFileVal.includes('image/webp'));
assert.ok(sharedFileVal.includes('application/pdf'));

const statusSql = readRel('supabase/migrations/20270102031413_dating_phase_d_board_verify_status.sql');
assert.ok(statusSql.includes("'has_verify_doc', v_customer.verify_doc_url IS NOT NULL"));
assert.ok(!statusSql.includes("'verify_doc_url', v_customer.verify_doc_url"));

// 6. Security hardening migration & broadcast DB re-verification
const secSql = readRel('supabase/migrations/20270102041307_dating_phase_d_security_hardening.sql');
assert.ok(secSql.includes('INVALID_INPUT'));
assert.ok(secSql.includes('NOT_CONFIRMED'));
assert.ok(secSql.includes('INVALID_TARGET'));
assert.ok(secSql.includes('REVOKE ALL ON FUNCTION core.sync_dating_event_live_state() FROM PUBLIC, anon, authenticated'));
assert.ok(!boardUi.includes('applyLivePatch(payload'), 'Broadcast handler must never apply untrusted payloads directly');

// 7. Client-side file validator checks
const { validateDatingVerifyDocFile } = await import('./publicDatingService');
assert.equal(validateDatingVerifyDocFile({ type: 'image/jpeg', size: 1024 }), null);
assert.equal(validateDatingVerifyDocFile({ type: 'application/pdf', size: 5 * 1024 * 1024 }), null);
assert.ok(validateDatingVerifyDocFile({ type: 'image/svg+xml', size: 1024 }));
assert.ok(validateDatingVerifyDocFile({ type: 'image/png', size: 0 }));
assert.ok(validateDatingVerifyDocFile({ type: 'image/png', size: 11 * 1024 * 1024 }));

console.log('rotationDatingPhaseDContract.test.ts: ok');
