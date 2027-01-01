import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  computeReorderedEntryIds,
  countImportableLegacyEntries,
  isValidEventContestUuid,
  mapBoardStatusToDbStatus,
  mapDbStatusToBoardStatus,
  mergeDbEntriesWithStudents,
  resolveEventFeePaymentState,
  type PersistedEventContestEntry,
} from './eventContestHelpers';
import {
  eventToPianoRow,
  pianoRowToEvent,
} from '../../../services/adapters/sync/piano/eventMappers';

test('computeReorderedEntryIds produces unique ordered list without duplicates', () => {
  const entries = [
    { id: 'a', entryOrder: 1 },
    { id: 'b', entryOrder: 2 },
    { id: 'c', entryOrder: 3 },
  ];
  assert.deepEqual(computeReorderedEntryIds(entries, 'c', 1), ['c', 'a', 'b']);
  assert.deepEqual(computeReorderedEntryIds(entries, 'a', 99), ['b', 'c', 'a']);
  assert.deepEqual(computeReorderedEntryIds(entries, 'missing', 1), ['a', 'b', 'c']);
});

test('eventMappers preserves startTime/endTime/isAllDay metadata keys across round-trip', () => {
  const mapped = pianoRowToEvent({
    id: '8b3fcd91-672d-4e10-845a-4f951802bfda',
    title: '원내 리허설',
    start_date: '2026-12-22',
    end_date: null,
    event_type: 'concert',
    description: null,
    color: null,
    metadata: { startTime: '14:00', endTime: '16:00', isAllDay: false },
  });
  const backToRow = eventToPianoRow(
    { ...mapped, participantIds: ['40eb995c-89d5-4b6b-80d0-3e854b93d979'], participationFee: 30000 },
    'fe6a2f7a-a4b7-4b38-a185-4757dc4334d2'
  );
  assert.deepEqual(backToRow.metadata, {
    startTime: '14:00',
    endTime: '16:00',
    isAllDay: false,
    participantIds: ['40eb995c-89d5-4b6b-80d0-3e854b93d979'],
    participationFee: 30000,
  });
});

test('status mapping: board 3-state <-> DB 6-state', () => {
  assert.equal(mapBoardStatusToDbStatus('participating'), 'confirmed');
  assert.equal(mapBoardStatusToDbStatus('pending'), 'pending');
  assert.equal(mapBoardStatusToDbStatus('declined'), 'declined');

  assert.equal(mapDbStatusToBoardStatus('confirmed'), 'participating');
  assert.equal(mapDbStatusToBoardStatus('registered'), 'participating');
  assert.equal(mapDbStatusToBoardStatus('performed'), 'participating');
  assert.equal(mapDbStatusToBoardStatus('pending'), 'pending');
  assert.equal(mapDbStatusToBoardStatus('declined'), 'declined');
  assert.equal(mapDbStatusToBoardStatus('absent'), 'declined');
  assert.equal(mapDbStatusToBoardStatus(null), 'pending');
});

test('resolveEventFeePaymentState: ledger > manual > unpaid', () => {
  assert.equal(resolveEventFeePaymentState({ ledgerPaid: true, feePaidManual: false }), 'ledger_paid');
  assert.equal(resolveEventFeePaymentState({ ledgerPaid: true, feePaidManual: true }), 'ledger_paid');
  assert.equal(resolveEventFeePaymentState({ ledgerPaid: false, feePaidManual: true }), 'manual_paid');
  assert.equal(resolveEventFeePaymentState({ ledgerPaid: false, feePaidManual: false }), 'unpaid');
});

test('mergeDbEntriesWithStudents preserves DB piece/scores/awards and falls back cleanly', () => {
  const dbEntries: PersistedEventContestEntry[] = [
    {
      id: 'entry-1',
      organizationId: 'org-1',
      contestId: 'contest-1',
      participantId: 'stu-1',
      participantName: '김민수',
      performancePiece: '쇼팽 녹턴',
      entryOrder: 3,
      scoreDetails: { technique: 94, expression: 96 },
      finalScore: 95,
      awardTitle: '대상 (Grand Prize)',
      certificateIssued: true,
      status: 'performed',
      feePaidManual: true,
      feeNote: '현장 수령',
      participationMemo: null,
      createdAt: '2027-01-01T00:00:00Z',
      updatedAt: '2027-01-01T00:00:00Z',
    },
  ];

  const merged = mergeDbEntriesWithStudents({
    students: [
      { id: 'stu-1', name: '김민수', grade: '초3' },
      { id: 'stu-2', name: '이서연', grade: '초5' },
      { id: 'stu-3', name: '박지호' },
    ],
    knownParticipantIds: ['stu-2'],
    dbEntries,
  });

  assert.equal(merged[0].status, 'participating');
  assert.equal(merged[0].pieceTitle, '쇼팽 녹턴');
  assert.equal(merged[0].entryOrder, 3);
  assert.equal(merged[0].finalScore, 95);
  assert.equal(merged[0].awardTitle, '대상 (Grand Prize)');
  assert.equal(merged[0].feePaid, true);

  assert.equal(merged[1].status, 'participating');
  assert.equal(merged[1].pieceTitle, '');
  assert.equal(merged[1].feePaid, false);

  assert.equal(merged[2].status, 'pending');
});

test('countImportableLegacyEntries ignores students already persisted in DB', () => {
  const legacy = [
    { studentId: 'stu-1', studentName: '김민수', status: 'participating' as const, pieceTitle: '옛곡', feePaid: false },
    { studentId: 'stu-2', studentName: '이서연', status: 'pending' as const, pieceTitle: '새곡', feePaid: true },
  ];
  const existing = [{ participantId: 'stu-1' } as PersistedEventContestEntry];
  assert.equal(countImportableLegacyEntries(legacy, existing), 1);
});

test('isValidEventContestUuid accepts v1-v5 UUIDs and rejects local IDs', () => {
  assert.equal(isValidEventContestUuid('64ed9afe-c8f4-4f2a-bc7d-dd9fd8a9d0f2'), true);
  assert.equal(isValidEventContestUuid('ev_local_123'), false);
  assert.equal(isValidEventContestUuid(''), false);
  assert.equal(isValidEventContestUuid(null), false);
});

test('Phase 2 migration SQL contract: RLS split, ON DELETE SET NULL, SECURITY DEFINER guards', () => {
  const migDir = join(import.meta.dirname, '../../../../supabase/migrations');
  const schemaSql = readFileSync(join(migDir, '20270101103048_event_contest_b_schema_and_rls.sql'), 'utf8');
  assert.match(schemaSql, /REFERENCES core\.events\(id\) ON DELETE SET NULL/);
  assert.match(schemaSql, /REFERENCES core\.customers\(id\) ON DELETE SET NULL/);
  assert.match(schemaSql, /event_contests_org_select/);
  assert.match(schemaSql, /event_contest_entries_org_update/);
  assert.match(schemaSql, /REVOKE ALL ON TABLE core\.event_contests FROM anon/);
  assert.match(schemaSql, /core\.is_org_staff_actor\(organization_id\)/);

  const rpcFiles = [
    '20270101103123_event_contest_b_rpc_ensure.sql',
    '20270101103145_event_contest_b_rpc_reorder.sql',
    '20270101103206_event_contest_b_rpc_import.sql',
    '20270101103218_event_contest_b_rpc_upsert.sql',
    '20270101103256_event_contest_b_rpc_sync.sql',
  ];
  for (const file of rpcFiles) {
    const sql = readFileSync(join(migDir, file), 'utf8');
    assert.match(sql, /SECURITY DEFINER/, `${file} missing SECURITY DEFINER`);
    assert.match(sql, /SET search_path = core, public, auth/, `${file} missing search_path`);
    assert.match(sql, /ERRCODE = '42501'/, `${file} missing 42501 guard`);
    assert.match(sql, /REVOKE ALL ON FUNCTION[\s\S]*FROM PUBLIC, anon/, `${file} missing REVOKE`);
    assert.match(sql, /GRANT EXECUTE ON FUNCTION[\s\S]*TO authenticated/, `${file} missing GRANT`);
  }
});
