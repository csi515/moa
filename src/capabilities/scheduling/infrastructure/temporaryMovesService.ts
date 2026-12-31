/**
 * core.schedule_temporary_moves DB 영속화 및 캐시 동기화 서비스.
 *
 * - Supabase 미설정 또는 비UUID(로컬 데모) 환경에서는 localStorage 폴백을 사용한다.
 * - 온라인 환경에서는 원격 오류를 숨기지 않고 throw 하여 멀티 기기 불일치를 방지한다.
 */
import type { DayOfWeek } from '@/core/staff/workWindow';
import { invalidateTenantQueries } from '@/core/query/tenantQueryKeys';
import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import type { Database, Json } from '@/lib/supabase/database.types';
import { todayIsoLocal } from '@/shared/utils/localDate';
import {
  deleteTemporaryMove,
  loadTemporaryMoves,
  replaceTemporaryMovesCache,
  saveTemporaryMove,
  swapTemporaryMoves,
  type TemporaryMoveRecord,
} from '../domain/temporaryMoveHelpers';

export const TEMPORARY_MOVES_QUERY_DOMAIN = 'temporary_moves';

export type TemporaryMoveDbRow = Database['core']['Tables']['schedule_temporary_moves']['Row'];

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID_RE.test(value.trim()));
}

export function canUseTemporaryMovesDb(organizationId: string | null | undefined): boolean {
  return Boolean(isSupabaseConfigured() && isValidUuid(organizationId));
}

function parseHandoverNotes(value: Json | null | undefined): TemporaryMoveRecord['handoverNotes'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const obj = value as Record<string, unknown>;
  const latestSong = typeof obj.latestSong === 'string' ? obj.latestSong : undefined;
  const progress = typeof obj.progress === 'string' ? obj.progress : undefined;
  const teacherMemo = typeof obj.teacherMemo === 'string' ? obj.teacherMemo : undefined;
  if (!latestSong && !progress && !teacherMemo) return undefined;
  return { latestSong, progress, teacherMemo };
}

export function mapTemporaryMoveRow(row: TemporaryMoveDbRow): TemporaryMoveRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    originalDay: row.original_day as DayOfWeek,
    originalStartTime: row.original_start_time,
    targetDay: row.target_day as DayOfWeek,
    targetStartTime: row.target_start_time,
    targetDate: row.target_date,
    weekStartDate: row.week_start_date,
    createdAt: row.created_at,
    memo: row.memo ?? undefined,
    isSwap: Boolean(row.is_swap),
    handoverNotes: parseHandoverNotes(row.handover_notes),
    fromTeacherName: row.from_teacher_name ?? undefined,
    targetTeacherName: row.target_teacher_name ?? undefined,
    shuttleChecked: row.shuttle_checked,
  };
}

function toHandoverJson(notes: TemporaryMoveRecord['handoverNotes']): Json | null {
  if (!notes) return null;
  const obj: Record<string, string> = {};
  if (notes.latestSong) obj.latestSong = notes.latestSong;
  if (notes.progress) obj.progress = notes.progress;
  if (notes.teacherMemo) obj.teacherMemo = notes.teacherMemo;
  return Object.keys(obj).length > 0 ? obj : null;
}

export function invalidateTemporaryMovesQueries(organizationId?: string | null): void {
  invalidateTenantQueries(TEMPORARY_MOVES_QUERY_DOMAIN, organizationId ?? undefined);
}

/**
 * 조직 전체 임시 이동 목록 조회 (기본 최근 60일 ~ 향후 일정).
 * 조회 성공 시 로컬 캐시 미러를 동기화한다.
 */
export async function fetchTemporaryMoves(
  organizationId: string | null | undefined,
  options?: { fromDate?: string; toDate?: string }
): Promise<TemporaryMoveRecord[]> {
  if (!canUseTemporaryMovesDb(organizationId)) {
    const local = loadTemporaryMoves();
    return local.filter((m) => {
      const d = m.targetDate || m.weekStartDate || '';
      if (options?.fromDate && d < options.fromDate) return false;
      if (options?.toDate && d > options.toDate) return false;
      return true;
    });
  }

  const client = getCoreClient();
  let query = client
    .from('schedule_temporary_moves')
    .select('*')
    .eq('organization_id', organizationId!)
    .order('target_date', { ascending: true })
    .order('target_start_time', { ascending: true });

  if (options?.fromDate) query = query.gte('target_date', options.fromDate);
  if (options?.toDate) query = query.lte('target_date', options.toDate);

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || '임시 수업 이동 목록을 불러오지 못했습니다.');
  }

  const mapped = (data || []).map((row) => mapTemporaryMoveRow(row as TemporaryMoveDbRow));
  if (!options?.fromDate && !options?.toDate) {
    replaceTemporaryMovesCache(mapped);
  }
  return mapped;
}

/**
 * 임시 수업 이동 저장 (연쇄 이동 시 서버 RPC에서 최초 original_day/original_start_time 보존).
 */
export async function saveTemporaryMoveWithSync(
  organizationId: string | null | undefined,
  record: TemporaryMoveRecord
): Promise<TemporaryMoveRecord> {
  if (!canUseTemporaryMovesDb(organizationId) || !isValidUuid(record.studentId)) {
    saveTemporaryMove(record);
    invalidateTemporaryMovesQueries(organizationId);
    return record;
  }

  const client = getCoreClient();
  const { data, error } = await client.rpc('upsert_schedule_temporary_move', {
    p_organization_id: organizationId!,
    p_student_id: record.studentId,
    p_student_name: record.studentName,
    p_original_day: record.originalDay,
    p_original_start_time: record.originalStartTime,
    p_target_day: record.targetDay,
    p_target_start_time: record.targetStartTime,
    p_target_date: record.targetDate,
    p_week_start_date: record.weekStartDate || record.targetDate,
    p_memo: record.memo ?? null,
    p_is_swap: record.isSwap === true,
    p_handover_notes: toHandoverJson(record.handoverNotes),
    p_from_teacher_name: record.fromTeacherName ?? null,
    p_target_teacher_name: record.targetTeacherName ?? null,
    p_shuttle_checked: record.shuttleChecked !== false,
  });

  if (error || !data) {
    throw new Error(error?.message || '임시 수업 이동 저장에 실패했습니다.');
  }

  const saved = mapTemporaryMoveRow(data as unknown as TemporaryMoveDbRow);
  saveTemporaryMove(saved);
  invalidateTemporaryMovesQueries(organizationId);
  return saved;
}

/**
 * 두 학생의 당일/특정일 슬롯 원자 맞교환.
 */
export async function swapTemporaryMovesWithSync(
  organizationId: string | null | undefined,
  params: {
    studentA: { id: string; name: string };
    classA: { startTime: string; day: DayOfWeek };
    studentB: { id: string; name: string };
    classB: { startTime: string; day: DayOfWeek };
    targetDate?: string;
  }
): Promise<{ recordA: TemporaryMoveRecord; recordB: TemporaryMoveRecord }> {
  const targetDate = params.targetDate || todayIsoLocal();
  if (
    !canUseTemporaryMovesDb(organizationId) ||
    !isValidUuid(params.studentA.id) ||
    !isValidUuid(params.studentB.id)
  ) {
    const result = swapTemporaryMoves({ ...params, targetDate });
    invalidateTemporaryMovesQueries(organizationId);
    return result;
  }

  const client = getCoreClient();
  const { data, error } = await client.rpc('swap_schedule_temporary_moves', {
    p_organization_id: organizationId!,
    p_target_date: targetDate,
    p_student_a_id: params.studentA.id,
    p_student_a_name: params.studentA.name,
    p_day_a: params.classA.day,
    p_start_time_a: params.classA.startTime,
    p_student_b_id: params.studentB.id,
    p_student_b_name: params.studentB.name,
    p_day_b: params.classB.day,
    p_start_time_b: params.classB.startTime,
  });

  if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(error?.message || '수업 시간 맞교환 저장에 실패했습니다.');
  }

  const payload = data as { record_a?: TemporaryMoveDbRow; record_b?: TemporaryMoveDbRow };
  if (!payload.record_a || !payload.record_b) {
    throw new Error('맞교환 응답 형식이 올바르지 않습니다.');
  }

  const recordA = mapTemporaryMoveRow(payload.record_a);
  const recordB = mapTemporaryMoveRow(payload.record_b);
  saveTemporaryMove(recordA);
  saveTemporaryMove(recordB);
  invalidateTemporaryMovesQueries(organizationId);
  return { recordA, recordB };
}

/**
 * 임시 수업 이동 취소(원복).
 */
export async function deleteTemporaryMoveWithSync(
  organizationId: string | null | undefined,
  moveId: string
): Promise<void> {
  if (!canUseTemporaryMovesDb(organizationId) || !isValidUuid(moveId)) {
    deleteTemporaryMove(moveId);
    invalidateTemporaryMovesQueries(organizationId);
    return;
  }

  const client = getCoreClient();
  const { error } = await client
    .from('schedule_temporary_moves')
    .delete()
    .eq('organization_id', organizationId!)
    .eq('id', moveId);

  if (error) {
    throw new Error(error.message || '임시 수업 이동 원복에 실패했습니다.');
  }

  deleteTemporaryMove(moveId);
  invalidateTemporaryMovesQueries(organizationId);
}
