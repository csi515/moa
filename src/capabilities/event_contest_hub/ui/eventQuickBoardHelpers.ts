/**
 * Piano Recital & Competition Quick Participation Board Helpers
 *
 * 정기 연주회 및 콩쿠르 신청 기간에 고객별 참가 상태(참가/고민중/불참),
 * 참가곡명, 참가비 납부 여부를 실시간으로 1터치 취합하는 도메인 헬퍼.
 *
 * 테넌트 격리: localStorage 키에 organizationId를 반드시 포함한다.
 */
import type { AcademyEvent } from '@/core/events';
import type { ContestEntry, EventContest } from '../domain/eventContestEngine';

export type RecitalStatus = 'participating' | 'pending' | 'declined';

export interface RecitalQuickEntry {
  studentId: string;
  studentName: string;
  grade?: string;
  level?: string;
  status: RecitalStatus;
  pieceTitle: string; // 연주 참가곡명
  feePaid: boolean; // 참가비 입금 완료 여부
  updatedAt?: string;
}

export interface RecitalBoardStats {
  totalCount: number;
  participatingCount: number;
  declinedCount: number;
  pendingCount: number;
  participationRate: number; // 0 ~ 100 (%)
  feePaidCount: number;
}

export const RECITAL_STATUS_LABELS: Record<
  RecitalStatus,
  { label: string; badgeClass: string; icon: string }
> = {
  participating: {
    label: '참가 확정',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: '🟢',
  },
  pending: {
    label: '고민 중 (상담 필요)',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: '🟡',
  },
  declined: {
    label: '불참',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
    icon: '⚪',
  },
};

export const STORAGE_KEY_RECITAL_BOARD_PREFIX = 'moa_piano_recital_quick_board_';

/**
 * 테넌트 격리된 취합 보드 localStorage 키 생성.
 * organizationId가 없는 경우 'unscoped' 네임스페이스로 격리한다.
 */
export function buildOrgScopedRecitalBoardKey(
  eventId: string,
  organizationId?: string | null,
  prefix = STORAGE_KEY_RECITAL_BOARD_PREFIX
): string {
  const safeOrg = (organizationId || 'unscoped').trim() || 'unscoped';
  return `${prefix}${safeOrg}_${eventId}`;
}

/**
 * 강사 스코프 동기화 시 타 강사 소속 기존 참가자를 보존하며 병합한다.
 */
export function mergeScopedParticipantIds(params: {
  existingParticipantIds: readonly string[];
  scopedCustomerIds: readonly string[];
  nextScopedParticipatingIds: readonly string[];
  isScoped: boolean;
}): string[] {
  const dedupedNext = Array.from(new Set(params.nextScopedParticipatingIds));
  if (!params.isScoped) {
    return dedupedNext;
  }
  const scopedSet = new Set(params.scopedCustomerIds);
  const preservedOthers = params.existingParticipantIds.filter((id) => !scopedSet.has(id));
  return Array.from(new Set([...preservedOthers, ...dedupedNext]));
}

/**
 * YYYY-MM-DD 날짜 문자열 간 D-day 일수 계산 (UTC 기준 결정론적 연산)
 */
export function calculateEventDDay(startDate: string, todayYmd: string): number {
  const [ty, tm, td] = todayYmd.split('-').map(Number);
  const [ey, em, ed] = startDate.split('-').map(Number);
  if ([ty, tm, td, ey, em, ed].some((n) => !Number.isFinite(n))) return 0;
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / 86_400_000);
}

/**
 * core.events(AcademyEvent) → eventContestEngine EventContest 어댑터 (Option B 순수 연계)
 */
export function buildContestFromAcademyEvent(
  event: AcademyEvent,
  organizationId?: string | null,
  venueFallback = '모아 음악학원'
): EventContest {
  return {
    id: event.id,
    organizationId: organizationId || 'local',
    title: event.title,
    eventCategory: event.type === 'competition' ? 'contest' : 'concert',
    eventDate: event.startDate,
    venueName: venueFallback,
    entryFee: Number(event.participationFee ?? 0),
    registrationDeadline: event.startDate,
    status: 'open',
  };
}

/**
 * 취합 보드의 참가 확정 항목 → 큐시트/전자상장용 ContestEntry[] 어댑터
 */
export function buildContestEntriesFromQuickEntries(
  event: AcademyEvent,
  entries: readonly RecitalQuickEntry[],
  organizationId?: string | null
): ContestEntry[] {
  const participating = entries.filter((e) => e.status === 'participating');
  return participating.map((entry, idx) => ({
    id: `${event.id}_${entry.studentId}`,
    organizationId: organizationId || 'local',
    contestId: event.id,
    participantId: entry.studentId,
    participantName: entry.studentName,
    performancePiece: entry.pieceTitle.trim() || '곡명 미정',
    entryOrder: idx + 1,
    scoreDetails: {},
    finalScore: 0,
    awardTitle: event.type === 'competition' ? '참가상' : '연주 참가증',
    certificateIssued: false,
    status: 'confirmed',
  }));
}

/**
 * 실시간 참가율 및 통계 집계
 */
export function calculateRecitalBoardStats(entries: RecitalQuickEntry[]): RecitalBoardStats {
  const totalCount = entries.length;
  if (totalCount === 0) {
    return {
      totalCount: 0,
      participatingCount: 0,
      declinedCount: 0,
      pendingCount: 0,
      participationRate: 0,
      feePaidCount: 0,
    };
  }

  let participatingCount = 0;
  let declinedCount = 0;
  let pendingCount = 0;
  let feePaidCount = 0;

  for (const entry of entries) {
    if (entry.status === 'participating') {
      participatingCount += 1;
      if (entry.feePaid) feePaidCount += 1;
    } else if (entry.status === 'declined') {
      declinedCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  const participationRate = Math.round((participatingCount / totalCount) * 100);

  return {
    totalCount,
    participatingCount,
    declinedCount,
    pendingCount,
    participationRate,
    feePaidCount,
  };
}

/**
 * 로컬스토리지에서 특정 조직/행사의 고객 취합 엔트리 맵 로드
 */
export function loadRecitalStoredMap(
  eventId: string,
  prefix = STORAGE_KEY_RECITAL_BOARD_PREFIX,
  organizationId?: string | null
): Record<string, Partial<RecitalQuickEntry>> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const key = buildOrgScopedRecitalBoardKey(eventId, organizationId, prefix);
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * 전체 재원 고객 목록과 행사 참가자 ID를 조합하여 일괄 취합 엔트리 리스트 생성
 */
export function buildRecitalQuickEntries(
  eventId: string,
  students: Array<{ id: string; name: string; grade?: string; level?: string }>,
  knownParticipantIds: string[] = [],
  prefix = STORAGE_KEY_RECITAL_BOARD_PREFIX,
  organizationId?: string | null
): RecitalQuickEntry[] {
  const stored = loadRecitalStoredMap(eventId, prefix, organizationId);
  const knownSet = new Set(knownParticipantIds);

  return students.map((s) => {
    const saved = stored[s.id];

    // 저장된 상태가 있다면 우선, 없다면 행사 참가자 목록에 있으면 participating, 아니면 pending
    const status: RecitalStatus = saved?.status
      ? saved.status
      : knownSet.has(s.id)
      ? 'participating'
      : 'pending';

    return {
      studentId: s.id,
      studentName: s.name,
      grade: s.grade,
      level: s.level,
      status,
      pieceTitle: saved?.pieceTitle || '',
      feePaid: saved?.feePaid ?? false,
      updatedAt: saved?.updatedAt,
    };
  });
}

/**
 * 단일 고객의 상태/곡명/참가비 변경 사항 저장 (조직 스코프 키 격리)
 */
export function saveRecitalQuickEntry(
  eventId: string,
  entry: RecitalQuickEntry,
  prefix = STORAGE_KEY_RECITAL_BOARD_PREFIX,
  organizationId?: string | null,
  updatedAt?: string
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const key = buildOrgScopedRecitalBoardKey(eventId, organizationId, prefix);
    const stored = loadRecitalStoredMap(eventId, prefix, organizationId);
    stored[entry.studentId] = {
      ...entry,
      updatedAt: updatedAt ?? new Date().toISOString(),
    };
    window.localStorage.setItem(key, JSON.stringify(stored));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * 검색 및 필터링 유틸리티
 */
export function filterRecitalEntries(
  entries: RecitalQuickEntry[],
  filter: 'all' | RecitalStatus,
  searchQuery: string
): RecitalQuickEntry[] {
  const q = searchQuery.trim().toLowerCase();

  return entries.filter((entry) => {
    if (filter !== 'all' && entry.status !== filter) {
      return false;
    }
    if (q) {
      const matchName = entry.studentName.toLowerCase().includes(q);
      const matchSong = entry.pieceTitle.toLowerCase().includes(q);
      const matchGrade = (entry.grade || '').toLowerCase().includes(q);
      return matchName || matchSong || matchGrade;
    }
    return true;
  });
}
