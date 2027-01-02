/**
 * Pure mappers & helpers for event_contest_hub Phase 2 (zero Supabase/DOM import).
 */
import type { Json } from '@/lib/supabase/database.types';
import {
  resolveFeePaymentState,
  type FeePaymentState,
} from '@/shared/billing/feePaymentState';
import {
  STORAGE_KEY_RECITAL_BOARD_PREFIX,
  loadRecitalStoredMap,
  type RecitalQuickEntry,
  type RecitalStatus,
} from '../ui/eventQuickBoardHelpers';

export type EventContestEntryDbStatus =
  | 'pending'
  | 'declined'
  | 'registered'
  | 'confirmed'
  | 'performed'
  | 'absent';

export type EventFeePaymentState = FeePaymentState;

export interface PersistedEventContest {
  id: string;
  organizationId: string;
  sourceEventId: string | null;
  title: string;
  eventCategory: 'concert' | 'contest' | 'exhibition' | 'tournament';
  eventDate: string;
  venueName: string;
  entryFee: number;
  registrationDeadline: string;
  rubricCriteria: Array<{ id: string; name: string; maxScore: number }>;
  status: 'draft' | 'open' | 'in_progress' | 'completed' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface PersistedEventContestEntry {
  id: string;
  organizationId: string;
  contestId: string;
  participantId: string | null;
  participantName: string;
  performancePiece: string;
  entryOrder: number;
  scoreDetails: Record<string, number>;
  finalScore: number;
  awardTitle: string | null;
  certificateIssued: boolean;
  status: EventContestEntryDbStatus;
  feePaidManual: boolean;
  feeNote: string | null;
  participationMemo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LegacyLocalBoardItem {
  studentId: string;
  studentName: string;
  status: RecitalStatus;
  pieceTitle: string;
  feePaid: boolean;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidEventContestUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID_RE.test(value.trim()));
}

/** 보드 3상태 → DB 6상태 */
export function mapBoardStatusToDbStatus(status: RecitalStatus): EventContestEntryDbStatus {
  if (status === 'participating') return 'confirmed';
  if (status === 'declined') return 'declined';
  return 'pending';
}

/** DB 6상태 → 보드 3상태 (registered/confirmed/performed 모두 참가 확정 그룹으로 표시) */
export function mapDbStatusToBoardStatus(
  status: string | null | undefined
): RecitalStatus {
  if (status === 'confirmed' || status === 'registered' || status === 'performed') {
    return 'participating';
  }
  if (status === 'declined' || status === 'absent') {
    return 'declined';
  }
  return 'pending';
}

/** 참가비 납부 3상태 판정 (원장 확인 > 수동 확인 > 미납) */
export function resolveEventFeePaymentState(params: {
  ledgerPaid: boolean;
  feePaidManual: boolean;
}): EventFeePaymentState {
  return resolveFeePaymentState(params);
}

/** 로컬 스토리지 레거시 보드 데이터를 이관 후보 배열로 추출 (자동 삭제하지 않음) */
export function collectLocalLegacyRecitalEntries(
  eventId: string,
  organizationId?: string | null,
  prefix = STORAGE_KEY_RECITAL_BOARD_PREFIX
): LegacyLocalBoardItem[] {
  const stored = loadRecitalStoredMap(eventId, prefix, organizationId);
  const items: LegacyLocalBoardItem[] = [];
  for (const [studentId, raw] of Object.entries(stored)) {
    if (!raw || typeof raw !== 'object') continue;
    const status: RecitalStatus =
      raw.status === 'participating' || raw.status === 'declined' || raw.status === 'pending'
        ? raw.status
        : 'pending';
    const pieceTitle = typeof raw.pieceTitle === 'string' ? raw.pieceTitle : '';
    const feePaid = raw.feePaid === true;
    const studentName = typeof raw.studentName === 'string' ? raw.studentName : '';
    items.push({ studentId, studentName, status, pieceTitle, feePaid });
  }
  return items;
}

/** DB 행이 존재하는 참가자만 대상으로 레거시 항목 중 신규/미이관 건 수 확인 */
export function countImportableLegacyEntries(
  legacyItems: readonly LegacyLocalBoardItem[],
  existingDbEntries: readonly PersistedEventContestEntry[]
): number {
  const existingParticipantIds = new Set(
    existingDbEntries.map((e) => e.participantId).filter((id): id is string => Boolean(id))
  );
  return legacyItems.filter((item) => !existingParticipantIds.has(item.studentId)).length;
}

export function parseEventContestScoreDetails(value: Json | null | undefined): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(value)) {
    const n = Number(v);
    if (Number.isFinite(n)) result[k] = n;
  }
  return result;
}

export function parseEventContestRubricCriteria(
  value: Json | null | undefined
): Array<{ id: string; name: string; maxScore: number }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is { [key: string]: Json | undefined } =>
        Boolean(item && typeof item === 'object' && !Array.isArray(item))
    )
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `c-${idx + 1}`,
      name: typeof item.name === 'string' ? item.name : `항목 ${idx + 1}`,
      maxScore: Number.isFinite(Number(item.maxScore)) ? Number(item.maxScore) : 100,
    }));
}

export function mergeDbEntriesWithStudents(params: {
  students: ReadonlyArray<{ id: string; name: string; grade?: string; level?: string }>;
  knownParticipantIds: readonly string[];
  dbEntries: readonly PersistedEventContestEntry[];
}): Array<
  RecitalQuickEntry & {
    dbEntryId?: string;
    dbStatus?: EventContestEntryDbStatus;
    entryOrder?: number;
    scoreDetails?: Record<string, number>;
    finalScore?: number;
    awardTitle?: string | null;
    certificateIssued?: boolean;
    feeNote?: string | null;
    participationMemo?: string | null;
  }
> {
  const byParticipant = new Map<string, PersistedEventContestEntry>();
  for (const row of params.dbEntries) {
    if (row.participantId) byParticipant.set(row.participantId, row);
  }
  const knownSet = new Set(params.knownParticipantIds);

  return params.students.map((s) => {
    const db = byParticipant.get(s.id);
    if (db) {
      return {
        studentId: s.id,
        studentName: s.name,
        grade: s.grade,
        level: s.level,
        status: mapDbStatusToBoardStatus(db.status),
        pieceTitle: db.performancePiece,
        feePaid: db.feePaidManual,
        updatedAt: db.updatedAt,
        dbEntryId: db.id,
        dbStatus: db.status,
        entryOrder: db.entryOrder,
        scoreDetails: db.scoreDetails,
        finalScore: db.finalScore,
        awardTitle: db.awardTitle,
        certificateIssued: db.certificateIssued,
        feeNote: db.feeNote,
        participationMemo: db.participationMemo,
      };
    }
    return {
      studentId: s.id,
      studentName: s.name,
      grade: s.grade,
      level: s.level,
      status: knownSet.has(s.id) ? 'participating' : 'pending',
      pieceTitle: '',
      feePaid: false,
    };
  });
}

/**
 * Move a single entry ID to a 1-based target position without creating duplicate entry_order numbers.
 */
export function computeReorderedEntryIds(
  entries: ReadonlyArray<{ id: string; entryOrder: number }>,
  targetEntryId: string,
  desiredOrder: number
): string[] {
  const sorted = [...entries].sort((a, b) => a.entryOrder - b.entryOrder);
  const idx = sorted.findIndex((item) => item.id === targetEntryId);
  if (idx < 0) return sorted.map((item) => item.id);
  const [moved] = sorted.splice(idx, 1);
  const clampedIdx = Math.max(0, Math.min(sorted.length, Math.round(desiredOrder) - 1));
  sorted.splice(clampedIdx, 0, moved);
  return sorted.map((item) => item.id);
}
