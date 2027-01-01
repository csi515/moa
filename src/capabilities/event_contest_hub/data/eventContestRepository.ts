/**
 * event_contest_hub Phase 2 (2-1 B안) Repository
 *
 * - UI → Repository 경계 분리 (UI에서 Supabase 직접 호출 금지)
 * - 온라인(Supabase 설정 + 유효 UUID)에서는 core.event_contests / core.event_contest_entries RPC 사용
 * - 오프라인/로컬 데모 환경에서는 기존 로컬 스토리지 어댑터로 폴백
 * - 신규 로컬 스토리지 직접 조회 없이 eventQuickBoardHelpers의 SSOT 헬퍼만 재사용
 */
import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import type { Database, Json } from '@/lib/supabase/database.types';
import {
  isValidEventContestUuid,
  parseEventContestRubricCriteria,
  parseEventContestScoreDetails,
  type EventContestEntryDbStatus,
  type LegacyLocalBoardItem,
  type PersistedEventContest,
  type PersistedEventContestEntry,
} from './eventContestHelpers';

export * from './eventContestHelpers';

export type EventContestDbRow = Database['core']['Tables']['event_contests']['Row'];
export type EventContestEntryDbRow = Database['core']['Tables']['event_contest_entries']['Row'];

export interface UpsertEventContestEntryInput {
  organizationId: string;
  contestId: string;
  participantId: string | null;
  participantName: string;
  status?: EventContestEntryDbStatus;
  performancePiece?: string;
  feePaidManual?: boolean;
  feeNote?: string | null;
  participationMemo?: string | null;
  scoreDetails?: Record<string, number>;
  finalScore?: number;
  awardTitle?: string | null;
  certificateIssued?: boolean;
  entryOrder?: number;
}

export interface SyncParticipantsResult {
  contestId: string;
  participantIds: string[];
  confirmedCount: number;
}

export interface ImportLocalBoardResult {
  contestId: string;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
}

export function canUseEventContestDb(
  organizationId: string | null | undefined,
  eventId?: string | null
): boolean {
  if (!isSupabaseConfigured() || !isValidEventContestUuid(organizationId)) return false;
  if (eventId !== undefined && !isValidEventContestUuid(eventId)) return false;
  return true;
}

export function mapEventContestRow(row: EventContestDbRow): PersistedEventContest {
  return {
    id: row.id,
    organizationId: row.organization_id,
    sourceEventId: row.source_event_id ?? null,
    title: row.title,
    eventCategory: row.event_category as PersistedEventContest['eventCategory'],
    eventDate: row.event_date,
    venueName: row.venue_name,
    entryFee: Number(row.entry_fee ?? 0),
    registrationDeadline: row.registration_deadline,
    rubricCriteria: parseEventContestRubricCriteria(row.rubric_criteria),
    status: row.status as PersistedEventContest['status'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapEventContestEntryRow(row: EventContestEntryDbRow): PersistedEventContestEntry {
  return {
    id: row.id,
    organizationId: row.organization_id,
    contestId: row.contest_id,
    participantId: row.participant_id ?? null,
    participantName: row.participant_name,
    performancePiece: row.performance_piece ?? '',
    entryOrder: Number(row.entry_order ?? 1),
    scoreDetails: parseEventContestScoreDetails(row.score_details),
    finalScore: Number(row.final_score ?? 0),
    awardTitle: row.award_title ?? null,
    certificateIssued: Boolean(row.certificate_issued),
    status: row.status as EventContestEntryDbStatus,
    feePaidManual: Boolean(row.fee_paid_manual),
    feeNote: row.fee_note ?? null,
    participationMemo: row.participation_memo ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const EventContestRepository = {
  async ensureContestForEvent(params: {
    organizationId: string;
    sourceEventId: string;
    venueName?: string | null;
    eventCategory?: PersistedEventContest['eventCategory'] | null;
    entryFee?: number | null;
    registrationDeadline?: string | null;
    sourceEventFallback?: {
      title: string;
      startDate: string;
      endDate?: string;
      type: string;
      description?: string;
      color?: string;
      participantIds?: string[];
      participationFee?: number;
      metadata?: Record<string, unknown>;
    };
  }): Promise<PersistedEventContest> {
    const client = getCoreClient();
    const callEnsure = () =>
      client.rpc('ensure_event_contest_for_event', {
        p_organization_id: params.organizationId,
        p_source_event_id: params.sourceEventId,
        p_venue_name: params.venueName ?? null,
        p_event_category: params.eventCategory ?? null,
        p_entry_fee: params.entryFee ?? null,
        p_registration_deadline: params.registrationDeadline ?? null,
      });

    let { data, error } = await callEnsure();
    if (
      error &&
      params.sourceEventFallback &&
      /Source event not found/i.test(error.message || '')
    ) {
      const ev = params.sourceEventFallback;
      const baseMeta =
        ev.metadata && typeof ev.metadata === 'object' && !Array.isArray(ev.metadata)
          ? ev.metadata
          : {};
      const { error: upsertErr } = await client.from('events').upsert({
        id: params.sourceEventId,
        organization_id: params.organizationId,
        title: ev.title,
        start_date: ev.startDate,
        end_date: ev.endDate ?? null,
        event_type: ev.type,
        description: ev.description ?? null,
        color: ev.color ?? null,
        metadata: {
          ...baseMeta,
          participantIds: ev.participantIds ?? [],
          participationFee: ev.participationFee ?? 0,
        } as Json,
      });
      if (!upsertErr) {
        ({ data, error } = await callEnsure());
      }
    }

    if (error || !data) {
      throw new Error(error?.message || '행사 허브 레코드를 준비하지 못했습니다.');
    }
    return mapEventContestRow(data as unknown as EventContestDbRow);
  },

  async listEntries(
    organizationId: string,
    contestId: string
  ): Promise<PersistedEventContestEntry[]> {
    const client = getCoreClient();
    const { data, error } = await client
      .from('event_contest_entries')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('contest_id', contestId)
      .order('entry_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) {
      throw new Error(error.message || '참가자 목록을 불러오지 못했습니다.');
    }
    return (data || []).map((row) => mapEventContestEntryRow(row as EventContestEntryDbRow));
  },

  async upsertEntry(input: UpsertEventContestEntryInput): Promise<PersistedEventContestEntry> {
    const client = getCoreClient();
    const { data, error } = await client.rpc('upsert_event_contest_entry', {
      p_organization_id: input.organizationId,
      p_contest_id: input.contestId,
      p_participant_id: input.participantId,
      p_participant_name: input.participantName,
      p_status: input.status ?? null,
      p_performance_piece: input.performancePiece ?? null,
      p_fee_paid_manual: input.feePaidManual ?? null,
      p_fee_note: input.feeNote ?? null,
      p_participation_memo: input.participationMemo ?? null,
      p_score_details: input.scoreDetails ? (input.scoreDetails as unknown as Json) : null,
      p_final_score: input.finalScore ?? null,
      p_award_title: input.awardTitle ?? null,
      p_certificate_issued: input.certificateIssued ?? null,
      p_entry_order: input.entryOrder ?? null,
    });
    if (error || !data) {
      throw new Error(error?.message || '참가자 정보를 저장하지 못했습니다.');
    }
    return mapEventContestEntryRow(data as unknown as EventContestEntryDbRow);
  },

  async syncParticipants(params: {
    organizationId: string;
    sourceEventId: string;
    participatingCustomerIds: string[];
    scopedCustomerIds?: string[] | null;
  }): Promise<SyncParticipantsResult> {
    const client = getCoreClient();
    const { data, error } = await client.rpc('sync_event_contest_participants', {
      p_organization_id: params.organizationId,
      p_source_event_id: params.sourceEventId,
      p_participating_customer_ids: params.participatingCustomerIds,
      p_scoped_customer_ids: params.scopedCustomerIds ?? null,
    });
    if (error || !data) {
      throw new Error(error?.message || '참가 확정자 동기화에 실패했습니다.');
    }
    const payload = data as Record<string, unknown>;
    return {
      contestId: String(payload.contest_id ?? ''),
      participantIds: Array.isArray(payload.participant_ids)
        ? payload.participant_ids.map(String)
        : [],
      confirmedCount: Number(payload.confirmed_count ?? 0),
    };
  },

  async reorderEntries(params: {
    organizationId: string;
    contestId: string;
    orderedEntryIds: string[];
  }): Promise<{ contestId: string; updatedCount: number }> {
    const client = getCoreClient();
    const { data, error } = await client.rpc('reorder_event_contest_entries', {
      p_organization_id: params.organizationId,
      p_contest_id: params.contestId,
      p_ordered_entry_ids: params.orderedEntryIds,
    });
    if (error || !data) {
      throw new Error(error?.message || '순번을 재정렬하지 못했습니다.');
    }
    const payload = data as Record<string, unknown>;
    return {
      contestId: String(payload.contest_id ?? params.contestId),
      updatedCount: Number(payload.updated_count ?? 0),
    };
  },

  async importLocalBoardEntries(params: {
    organizationId: string;
    sourceEventId: string;
    entries: LegacyLocalBoardItem[];
    overwrite?: boolean;
  }): Promise<ImportLocalBoardResult> {
    const client = getCoreClient();
    const { data, error } = await client.rpc('import_local_recital_board_entries', {
      p_organization_id: params.organizationId,
      p_source_event_id: params.sourceEventId,
      p_entries: params.entries as unknown as Json,
      p_overwrite: params.overwrite === true,
    });
    if (error || !data) {
      throw new Error(error?.message || '로컬 보드 데이터를 가져오지 못했습니다.');
    }
    const payload = data as Record<string, unknown>;
    return {
      contestId: String(payload.contest_id ?? ''),
      createdCount: Number(payload.created_count ?? 0),
      updatedCount: Number(payload.updated_count ?? 0),
      skippedCount: Number(payload.skipped_count ?? 0),
    };
  },
};
