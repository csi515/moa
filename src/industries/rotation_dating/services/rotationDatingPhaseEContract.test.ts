import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../../..');
const readRel = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// 1. Phase E DB migrations & security guards
const evBoardSql = readRel('supabase/migrations/20270102042446_dating_phase_e_public_events_and_board.sql');
assert.ok(evBoardSql.includes('doc_retention_days'));
assert.ok(evBoardSql.includes('has_submitted_nps'));
assert.ok(evBoardSql.includes('nps_campaign_id'));

const npsRejoinSql = readRel('supabase/migrations/20270102042455_dating_phase_e_nps_and_rejoin_pass.sql');
assert.ok(npsRejoinSql.includes('submit_dating_nps_response'));
assert.ok(npsRejoinSql.includes('ALREADY_SUBMITTED'));
assert.ok(npsRejoinSql.includes('issue_dating_rejoin_pass'));
assert.ok(npsRejoinSql.includes('dating_rejoin:'));
assert.ok(npsRejoinSql.includes('42501'));
assert.ok(npsRejoinSql.includes('REVOKE ALL ON FUNCTION core.issue_dating_rejoin_pass'));

const purgeSql = readRel('supabase/migrations/20270102042507_dating_phase_e_purge_batch_service.sql');
assert.ok(purgeSql.includes('list_all_expired_dating_verify_docs_batch'));
assert.ok(purgeSql.includes('record_dating_verify_doc_purge_service'));
assert.ok(purgeSql.includes('FROM PUBLIC, anon, authenticated'));

// 2. Hardened Edge Functions (via _shared modules)
const uploadFn = readRel('supabase/functions/dating-verify-doc-upload-url/index.ts');
const sharedCors = readRel('supabase/functions/_shared/cors.ts');
const sharedFileVal = readRel('supabase/functions/_shared/fileValidation.ts');
assert.ok(uploadFn.includes('resolveCorsHeaders'));
assert.ok(sharedCors.includes('ALLOWED_ORIGINS'));
assert.ok(uploadFn.includes('MAX_UPLOADS_PER_CUSTOMER'));
assert.ok(uploadFn.includes('hasValidMagicBytes') && sharedFileVal.includes('hasValidMagicBytes'));

const batchFn = readRel('supabase/functions/daily-lifecycle-batch/index.ts');
assert.ok(batchFn.includes('list_all_expired_dating_verify_docs_batch'));
assert.ok(batchFn.includes('record_dating_verify_doc_purge_service'));
assert.ok(batchFn.includes('dating-verify-docs'));

// 3. P0/P2/P3 modular ERP UI tabs & shared QR modal
const mcTab = readRel('src/industries/rotation_dating/ui/DatingMcConsoleTab.tsx');
assert.ok(!mcTab.includes('.slice(0, 18)'), 'MC console table must show full slot list without 18-item slice cap');
assert.ok(mcTab.includes('window.print'));
assert.ok(mcTab.includes('휴식'));

const appTab = readRel('src/industries/rotation_dating/ui/DatingApplicationsTab.tsx');
assert.ok(appTab.includes('SearchField'));
assert.ok(appTab.includes('statusFilter'));
assert.ok(appTab.includes('quickSeatCode'));
assert.ok(appTab.includes("onAppAction(match.id, 'check_in')"));

const matchPanel = readRel('src/industries/rotation_dating/ui/DatingMatchResultsPanel.tsx');
assert.ok(matchPanel.includes('issueDatingRejoinPass'));
assert.ok(matchPanel.includes('할인권 발급'));

const shareQr = readRel('src/industries/rotation_dating/ui/DatingShareQrModal.tsx');
assert.ok(shareQr.includes('PublicQrShareModal'));
const consultQr = readRel('src/core/schedules/components/ConsultationQrModal.tsx');
assert.ok(consultQr.includes('PublicQrShareModal'));

const noticeModals = readRel('src/industries/rotation_dating/ui/DatingApplicationModals.tsx');
assert.ok(noticeModals.includes('participantUrl'));

const noticeEngine = readRel('src/industries/rotation_dating/domain/datingNoticeTemplates.ts');
assert.ok(noticeEngine.includes('recovery_link'));
assert.ok(noticeEngine.includes('participantUrl'));

const hubView = readRel('src/industries/rotation_dating/ui/RotationDatingHubView.tsx');
assert.ok(hubView.includes('DatingEventsTab'));
assert.ok(hubView.includes('DatingApplicationsTab'));
assert.ok(hubView.includes('DatingMcConsoleTab'));
assert.ok(hubView.includes('DatingVenuesTab'));

// 4. Public dating page dynamic retention & participant board P0/P1 polish
const pubPage = readRel('src/pages/public/PublicDatingPage.tsx');
assert.ok(pubPage.includes('fetchPublicDatingEventsWithPolicy'));
assert.ok(pubPage.includes('{docRetentionDays}일'));
assert.ok(!pubPage.includes('기본 30일'));

const boardUi = readRel('src/industries/rotation_dating/ui/PublicDatingParticipantBoard.tsx');
assert.ok(boardUi.includes('issueEntryPassTicket'));
assert.ok(boardUi.includes('renderEntryPassSvgDataUri'));
assert.ok(!boardUi.includes('dangerouslySetInnerHTML'), 'QR SVG ticket must render via safe img data URI');
const entryPassView = readRel('src/capabilities/entry_pass_ticket/ui/EntryPassTicketView.tsx');
assert.ok(entryPassView.includes('renderEntryPassSvgDataUri'));
assert.ok(!entryPassView.includes('dangerouslySetInnerHTML'), 'EntryPassTicketView must also use safe img data URI');
assert.ok(boardUi.includes('board.memos.find((m) => m.target_app_id === memoTargetId)'));
assert.ok(boardUi.includes('voteMsg1'));
assert.ok(boardUi.includes('m.message'));
assert.ok(boardUi.includes('submitDatingNpsResponse'));
assert.ok(boardUi.includes('has_submitted_nps'));

// 5. Verify notice template link injection behavior
const { buildDatingNoticeText } = await import('../domain/datingNoticeTemplates');
const rendered = buildDatingNoticeText('recovery_link', {
  participantName: '김민수',
  eventTitle: '강남 3040',
  eventDate: '2027-02-01',
  venueName: '강남 라운지',
  price: 50000,
  bankInfo: '123-456',
  seatCode: 'M-01',
  participantUrl: 'https://moa.example/c/demo/dating?token=tok123',
});
assert.ok(rendered.includes('https://moa.example/c/demo/dating?token=tok123'));

// 6. Phase F (P0+P1) hardening contracts
const phaseFSql = readRel('supabase/migrations/20270102053452_dating_phase_f_p0_p1_hardening.sql');
assert.ok(phaseFSql.includes('FOR UPDATE'));
assert.ok(phaseFSql.includes('TOKEN_EXPIRED'));
assert.ok(phaseFSql.includes('DUPLICATE_SELECTION'));
assert.ok(phaseFSql.includes('rotate_dating_application_token'));
assert.ok(phaseFSql.includes('idx_dating_customers_org_phone_digits'));
assert.ok(phaseFSql.includes('pv.message'));
assert.ok(phaseFSql.indexOf('v_clean_votes') < phaseFSql.indexOf('DELETE FROM core.dating_votes'));

const purgeWorkflow = readRel('.github/workflows/daily-dating-purge.yml');
assert.ok(purgeWorkflow.includes('daily-lifecycle-batch'));
assert.ok(purgeWorkflow.includes('LIFECYCLE_CRON_SECRET'));

assert.ok(uploadFn.includes('FILE_VERIFICATION_FAILED'));
assert.ok(uploadFn.includes('actualSize <= 0'));
assert.ok(hubView.includes('<TabBar<HubTab>'));
assert.ok(hubView.includes('failedItems.push(item)'));
assert.ok(hubView.includes('handleRotateToken'));

// 7. Phase G (P2) rejoin pass guards & shared UI/hook adoption
const phaseGSql = readRel('supabase/migrations/20270102053936_dating_phase_g_rejoin_pass_guards.sql');
assert.ok(phaseGSql.includes('NOT_CONFIRMED'));
assert.ok(phaseGSql.includes('ALREADY_MATCHED'));
assert.ok(phaseGSql.includes('FOR UPDATE'));

assert.ok(pubPage.includes('normalizeToE164'));
assert.ok(pubPage.includes('useAsyncLock'));
assert.ok(pubPage.includes('EmptyState'));
assert.ok(pubPage.includes('다시 시도'));

const boardSectionsUi = readRel('src/industries/rotation_dating/ui/ParticipantBoardSections.tsx');
assert.ok(boardUi.includes('useAsyncLock'));
assert.ok(boardSectionsUi.includes('내가 제출한 선택 요약'));

assert.ok(matchPanel.includes('SummaryMetricCard'));
assert.ok(matchPanel.includes('EmptyState'));
assert.ok(matchPanel.includes('useAsyncLock'));
assert.ok(hubView.includes('useDirtyFormGuard'));

console.log('rotationDatingPhaseEContract.test.ts: ok');
