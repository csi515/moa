import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  isValidUuid,
  mapTemporaryMoveRow,
  type TemporaryMoveDbRow,
} from './temporaryMovesService';
import {
  loadTemporaryMoves,
  replaceTemporaryMovesCache,
  STORAGE_KEY_TEMPORARY_MOVES,
} from '../domain/temporaryMoveHelpers';

test('isValidUuid: UUID v4 및 비UUID 로컬 식별자 구분', () => {
  assert.equal(isValidUuid('99999999-8888-4777-8666-555555555555'), true);
  assert.equal(isValidUuid('temp_move_st1_12345'), false);
  assert.equal(isValidUuid('default-org'), false);
  assert.equal(isValidUuid(null), false);
  assert.equal(isValidUuid(''), false);
});

test('mapTemporaryMoveRow: DB row → TemporaryMoveRecord 매핑 및 handover_notes 복원', () => {
  const row: TemporaryMoveDbRow = {
    id: '11111111-2222-4333-8444-555555555555',
    organization_id: '99999999-8888-4777-8666-555555555555',
    student_id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
    student_name: '김민준',
    original_day: '월',
    original_start_time: '14:00',
    target_day: '화',
    target_start_time: '16:00',
    target_date: '2026-12-31',
    week_start_date: '2026-12-28',
    memo: '병원 진료',
    is_swap: false,
    handover_notes: {
      latestSong: '체르니 30번 5번',
      progress: '양손 연습 중',
      teacherMemo: '손목 릴랙스 확인',
    },
    from_teacher_name: '김선생',
    target_teacher_name: '이선생',
    shuttle_checked: true,
    created_by: null,
    created_at: '2026-12-31T01:00:00Z',
    updated_at: '2026-12-31T01:00:00Z',
  };

  const mapped = mapTemporaryMoveRow(row);
  assert.equal(mapped.id, row.id);
  assert.equal(mapped.studentId, row.student_id);
  assert.equal(mapped.originalDay, '월');
  assert.equal(mapped.originalStartTime, '14:00');
  assert.equal(mapped.targetDay, '화');
  assert.equal(mapped.targetStartTime, '16:00');
  assert.equal(mapped.targetDate, '2026-12-31');
  assert.equal(mapped.handoverNotes?.latestSong, '체르니 30번 5번');
  assert.equal(mapped.fromTeacherName, '김선생');
  assert.equal(mapped.targetTeacherName, '이선생');
  assert.equal(mapped.shuttleChecked, true);
});

test('replaceTemporaryMovesCache: DB 조회 결과로 캐시 전체 교체', () => {
  const mockStorage: Record<string, string> = {};
  (globalThis as unknown as { window?: { localStorage?: unknown } }).window = {
    localStorage: {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, val: string) => {
        mockStorage[key] = val;
      },
    },
  };

  const key = `${STORAGE_KEY_TEMPORARY_MOVES}_test_replace`;
  replaceTemporaryMovesCache(
    [
      {
        id: 'm-1',
        studentId: 's-1',
        studentName: '박서준',
        originalDay: '월',
        originalStartTime: '15:00',
        targetDay: '월',
        targetStartTime: '16:00',
        targetDate: '2026-12-31',
        weekStartDate: '2026-12-28',
        createdAt: '2026-12-31T01:00:00Z',
      },
    ],
    key
  );
  assert.equal(loadTemporaryMoves(key).length, 1);

  replaceTemporaryMovesCache([], key);
  assert.equal(loadTemporaryMoves(key).length, 0);
});

test('SQL migration contract: RLS, FK index, atomic RPC, anon revoke, chained-move preservation', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const sql = readFileSync(
    join(here, '../../../../supabase/migrations/20261231120000_schedule_temporary_moves.sql'),
    'utf8'
  );

  assert.match(sql, /CREATE TABLE IF NOT EXISTS core\.schedule_temporary_moves/);
  assert.match(sql, /UNIQUE \(organization_id, student_id, target_date\)/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /core\.is_org_staff_actor\(organization_id\)/);
  assert.match(sql, /idx_schedule_temporary_moves_student_id/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION core\.upsert_schedule_temporary_move/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION core\.swap_schedule_temporary_moves/);
  assert.match(sql, /REVOKE ALL ON FUNCTION core\.upsert_schedule_temporary_move[\s\S]*FROM PUBLIC, anon/);
  assert.match(sql, /REVOKE ALL ON FUNCTION core\.swap_schedule_temporary_moves[\s\S]*FROM PUBLIC, anon/);
  // DO UPDATE 절에서 original_day / original_start_time 을 덮어쓰지 않아야 최초 원본이 보존된다
  const doUpdatePart = sql.split('DO UPDATE SET')[1]?.split('RETURNING')[0] || '';
  assert.equal(doUpdatePart.includes('original_day ='), false);
  assert.equal(doUpdatePart.includes('original_start_time ='), false);
});
