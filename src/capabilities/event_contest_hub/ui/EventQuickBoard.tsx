import { Button } from '@/shared/components/ui/Button';
import { StatusBadge } from '@/shared/components/ui';
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { LocalStorageNoticeBanner } from '@/shared/components';
import {
  RecitalQuickEntry,
  RecitalStatus,
  STORAGE_KEY_RECITAL_BOARD_PREFIX,
  calculateRecitalBoardStats,
  buildRecitalQuickEntries,
  saveRecitalQuickEntry,
  filterRecitalEntries,
  buildContestFromAcademyEvent,
  buildContestEntriesFromQuickEntries,
} from './eventQuickBoardHelpers';
import {
  EventContestRepository,
  canUseEventContestDb,
  collectLocalLegacyRecitalEntries,
  computeReorderedEntryIds,
  countImportableLegacyEntries,
  isValidEventContestUuid,
  mapBoardStatusToDbStatus,
  mergeDbEntriesWithStudents,
  type EventContestEntryDbStatus,
  type LegacyLocalBoardItem,
  type PersistedEventContest,
  type PersistedEventContestEntry,
} from '../data/eventContestRepository';
import {
  assembleContestCueSheet,
  type ContestEntry,
  type EventContest,
} from '../domain/eventContestEngine';
import { type EventRepertoireOption } from '../domain/eventNoticeAndAwardHelpers';
import { EventEntryAwardModal } from './EventEntryAwardModal';
import { EventQuickBoardSummary } from './EventQuickBoardSummary';
import { EventQuickBoardRow, type BoardRowEntry } from './EventQuickBoardRow';
import type { AcademyEvent } from '@/core/events';
import { useTerminology } from '@/core/terminology';
import { Database, Upload } from 'lucide-react';

export interface EventQuickBoardProps {
  event: AcademyEvent;
  organizationId?: string | null;
  venueName?: string;
  students: Array<{ id: string; name: string; grade?: string; level?: string }>;
  scopedCustomerIds?: readonly string[];
  isScoped?: boolean;
  ledgerPaidStudentIds?: ReadonlySet<string>;
  repertoireOptions?: EventRepertoireOption[];
  videoStudentIds?: ReadonlySet<string>;
  exportedEntryKeys?: ReadonlySet<string>;
  onNotify?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  onSyncParticipants: (studentIds: string[]) => void;
  onCopyCueSheet?: (text: string) => void;
  onCopyPendingNotice?: (entry: RecitalQuickEntry) => void;
  onOpenNoticeModal?: (contest: EventContest, entries: ContestEntry[]) => void;
  onPreviewAward?: (contest: EventContest, entry: ContestEntry) => void;
  onBatchPrintAwards?: (contest: EventContest, entries: ContestEntry[]) => void;
  onExportAchievements?: (entries: RecitalQuickEntry[]) => void;
  className?: string;
}

export const EventQuickBoard: React.FC<EventQuickBoardProps> = ({
  event,
  organizationId,
  venueName,
  students,
  scopedCustomerIds,
  isScoped = false,
  ledgerPaidStudentIds,
  repertoireOptions,
  videoStudentIds,
  exportedEntryKeys,
  onNotify,
  onSyncParticipants,
  onCopyCueSheet,
  onCopyPendingNotice,
  onOpenNoticeModal,
  onPreviewAward,
  onBatchPrintAwards,
  onExportAchievements,
  className = '',
}) => {
  const [entries, setEntries] = useState<BoardRowEntry[]>([]);
  const [persistedContest, setPersistedContest] = useState<PersistedEventContest | null>(null);
  const [dbMode, setDbMode] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [legacyItems, setLegacyItems] = useState<LegacyLocalBoardItem[]>([]);
  const [importableLegacyCount, setImportableLegacyCount] = useState(0);
  const [isImporting, setIsImporting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSavingModal, setIsSavingModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<{
    studentId: string;
    contestEntry: ContestEntry;
    feeNote?: string | null;
    participationMemo?: string | null;
  } | null>(null);

  const pieceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingPieceRef = useRef<Map<string, { entry: BoardRowEntry; pieceTitle: string }>>(new Map());
  const skipNextReloadIdsRef = useRef<string | null>(null);
  const persistRef = useRef<
    | ((
        entry: BoardRowEntry,
        patch: Partial<{
          status: RecitalStatus;
          dbStatus: EventContestEntryDbStatus;
          pieceTitle: string;
          feePaidManual: boolean;
          feeNote: string;
          participationMemo: string;
          scoreDetails: Record<string, number>;
          finalScore: number;
          awardTitle: string;
          certificateIssued: boolean;
          entryOrder: number;
        }>
      ) => Promise<PersistedEventContestEntry | null>)
    | null
  >(null);

  const { t } = useTerminology();
  const customerWord = t('customer.singular', '고객');
  const [filter, setFilter] = useState<'all' | RecitalStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState(false);
  const repertoireListId = `repertoire-options-${event.id}`;

  const participantIdsKey = (event.participantIds || []).slice().sort().join(',');
  const studentIdsKey = students.map((s) => s.id).sort().join(',');
  const canUseDb = canUseEventContestDb(organizationId, event.id);

  const hydrateLocalFallback = useCallback(() => {
    const initial = buildRecitalQuickEntries(
      event.id,
      students,
      event.participantIds || [],
      STORAGE_KEY_RECITAL_BOARD_PREFIX,
      organizationId
    );
    setEntries(initial);
    setPersistedContest(null);
    setDbMode(false);
    setLegacyItems([]);
    setImportableLegacyCount(0);
  }, [event.id, event.participantIds, organizationId, students]);

  useEffect(() => {
    if (skipNextReloadIdsRef.current !== null && skipNextReloadIdsRef.current === participantIdsKey) {
      skipNextReloadIdsRef.current = null;
      return;
    }

    let cancelled = false;
    setHasUnsyncedChanges(false);
    setDbError(null);

    if (!canUseDb || !organizationId) {
      hydrateLocalFallback();
      return () => {
        cancelled = true;
      };
    }

    const loadRemote = async () => {
      try {
        const contest = await EventContestRepository.ensureContestForEvent({
          organizationId,
          sourceEventId: event.id,
          venueName: venueName || undefined,
          eventCategory: event.type === 'competition' ? 'contest' : 'concert',
          entryFee: Number(event.participationFee ?? 0),
          registrationDeadline: event.startDate,
          sourceEventFallback: {
            title: event.title,
            startDate: event.startDate,
            endDate: event.endDate,
            type: event.type,
            description: event.description,
            color: event.color,
            participantIds: event.participantIds,
            participationFee: event.participationFee,
            metadata: event.metadata,
          },
        });
        const dbEntries = await EventContestRepository.listEntries(organizationId, contest.id);
        if (cancelled) return;
        setPersistedContest(contest);
        setDbMode(true);
        setEntries(
          mergeDbEntriesWithStudents({
            students,
            knownParticipantIds: event.participantIds || [],
            dbEntries,
          })
        );
        const localLegacy = collectLocalLegacyRecitalEntries(
          event.id,
          organizationId,
          STORAGE_KEY_RECITAL_BOARD_PREFIX
        );
        setLegacyItems(localLegacy);
        setImportableLegacyCount(countImportableLegacyEntries(localLegacy, dbEntries));
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : '클라우드 조회에 실패해 로컬 모드로 전환했습니다.';
        setDbError(message);
        hydrateLocalFallback();
        onNotify?.(message, 'warning');
      }
    };

    void loadRemote();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id, organizationId, participantIdsKey, studentIdsKey, canUseDb]);

  const stats = useMemo(() => {
    const enriched = entries.map((e) => ({
      ...e,
      feePaid: Boolean(e.feePaid || ledgerPaidStudentIds?.has(e.studentId)),
    }));
    return calculateRecitalBoardStats(enriched);
  }, [entries, ledgerPaidStudentIds]);

  const filtered = useMemo(
    () => filterRecitalEntries(entries, filter, searchQuery) as BoardRowEntry[],
    [entries, filter, searchQuery]
  );

  const contestModel = useMemo(
    () => buildContestFromAcademyEvent(event, organizationId, persistedContest?.venueName || venueName),
    [event, organizationId, persistedContest?.venueName, venueName]
  );

  const contestEntries = useMemo(() => {
    const base = buildContestEntriesFromQuickEntries(event, entries, organizationId);
    const rowByStudent = new Map(entries.map((e) => [e.studentId, e]));
    return base
      .map((ce, idx) => {
        const row = ce.participantId ? rowByStudent.get(ce.participantId) : undefined;
        return {
          ...ce,
          id: row?.dbEntryId || ce.id,
          entryOrder: row?.entryOrder ?? idx + 1,
          scoreDetails: row?.scoreDetails ?? ce.scoreDetails,
          finalScore: row?.finalScore ?? ce.finalScore,
          awardTitle: row?.awardTitle ?? ce.awardTitle,
          certificateIssued: row?.certificateIssued ?? ce.certificateIssued,
        };
      })
      .sort((a, b) => a.entryOrder - b.entryOrder);
  }, [event, entries, organizationId]);

  const applySavedDbRow = useCallback((saved: PersistedEventContestEntry) => {
    if (!saved.participantId) return;
    setEntries((prev) =>
      prev.map((row) =>
        row.studentId === saved.participantId
          ? {
              ...row,
              dbEntryId: saved.id,
              entryOrder: saved.entryOrder,
              scoreDetails: saved.scoreDetails,
              finalScore: saved.finalScore,
              awardTitle: saved.awardTitle,
              certificateIssued: saved.certificateIssued,
              feeNote: saved.feeNote,
              participationMemo: saved.participationMemo,
              updatedAt: saved.updatedAt,
            }
          : row
      )
    );
  }, []);

  const persistEntryToDb = useCallback(
    async (
      entry: BoardRowEntry,
      patch: Partial<{
        status: RecitalStatus;
        dbStatus: EventContestEntryDbStatus;
        pieceTitle: string;
        feePaidManual: boolean;
        feeNote: string;
        participationMemo: string;
        scoreDetails: Record<string, number>;
        finalScore: number;
        awardTitle: string;
        certificateIssued: boolean;
        entryOrder: number;
      }>
    ): Promise<PersistedEventContestEntry | null> => {
      if (!dbMode || !persistedContest || !organizationId || !isValidEventContestUuid(entry.studentId)) {
        return null;
      }
      const saved = await EventContestRepository.upsertEntry({
        organizationId,
        contestId: persistedContest.id,
        participantId: entry.studentId,
        participantName: entry.studentName,
        status: patch.dbStatus ?? (patch.status ? mapBoardStatusToDbStatus(patch.status) : undefined),
        performancePiece: patch.pieceTitle,
        feePaidManual: patch.feePaidManual,
        feeNote: patch.feeNote,
        participationMemo: patch.participationMemo,
        scoreDetails: patch.scoreDetails,
        finalScore: patch.finalScore,
        awardTitle: patch.awardTitle,
        certificateIssued: patch.certificateIssued,
        entryOrder: patch.entryOrder,
      });
      applySavedDbRow(saved);
      return saved;
    },
    [applySavedDbRow, dbMode, organizationId, persistedContest]
  );

  persistRef.current = persistEntryToDb;

  const flushPendingPiece = useCallback(async (studentId: string) => {
    const timer = pieceTimersRef.current.get(studentId);
    if (timer) {
      clearTimeout(timer);
      pieceTimersRef.current.delete(studentId);
    }
    const pending = pendingPieceRef.current.get(studentId);
    if (!pending) return;
    pendingPieceRef.current.delete(studentId);
    await persistRef.current?.(pending.entry, { pieceTitle: pending.pieceTitle });
  }, []);

  const flushAllPendingPieces = useCallback(async () => {
    const ids = Array.from(pendingPieceRef.current.keys());
    if (ids.length === 0) return;
    await Promise.allSettled(ids.map((id) => flushPendingPiece(id)));
  }, [flushPendingPiece]);

  // Flush pending debounced piece edits on unmount/event switch instead of dropping them
  useEffect(() => {
    return () => {
      void flushAllPendingPieces();
    };
  }, [event.id, flushAllPendingPieces]);

  const handleStatusChange = (studentId: string, nextStatus: RecitalStatus) => {
    const prevEntry = entries.find((e) => e.studentId === studentId);
    if (!prevEntry) return;
    const nextEntry = { ...prevEntry, status: nextStatus };
    setEntries((prev) => prev.map((e) => (e.studentId === studentId ? nextEntry : e)));
    setHasUnsyncedChanges(true);

    if (dbMode && persistedContest && organizationId && isValidEventContestUuid(studentId)) {
      void persistEntryToDb(nextEntry, { status: nextStatus }).catch((err) => {
        setEntries((prev) => prev.map((e) => (e.studentId === studentId ? prevEntry : e)));
        onNotify?.(err instanceof Error ? err.message : '상태 저장에 실패했습니다.', 'error');
      });
    } else {
      saveRecitalQuickEntry(event.id, nextEntry, STORAGE_KEY_RECITAL_BOARD_PREFIX, organizationId);
    }
  };

  const handlePieceChange = (studentId: string, pieceTitle: string) => {
    const target = entries.find((e) => e.studentId === studentId);
    if (!target) return;
    const nextEntry = { ...target, pieceTitle };
    setEntries((prev) => prev.map((e) => (e.studentId === studentId ? nextEntry : e)));

    if (dbMode && persistedContest && organizationId && isValidEventContestUuid(studentId)) {
      pendingPieceRef.current.set(studentId, { entry: nextEntry, pieceTitle });
      const prevTimer = pieceTimersRef.current.get(studentId);
      if (prevTimer) clearTimeout(prevTimer);
      const timer = setTimeout(() => {
        void flushPendingPiece(studentId).catch((err) => {
          onNotify?.(err instanceof Error ? err.message : '곡명 저장에 실패했습니다.', 'error');
        });
      }, 400);
      pieceTimersRef.current.set(studentId, timer);
    } else {
      saveRecitalQuickEntry(event.id, nextEntry, STORAGE_KEY_RECITAL_BOARD_PREFIX, organizationId);
    }
  };

  const handlePieceBlur = (studentId: string) => {
    if (!pendingPieceRef.current.has(studentId)) return;
    void flushPendingPiece(studentId).catch((err) => {
      onNotify?.(err instanceof Error ? err.message : '곡명 저장에 실패했습니다.', 'error');
    });
  };

  const handleFeePaidToggle = (studentId: string) => {
    const prevEntry = entries.find((e) => e.studentId === studentId);
    if (!prevEntry) return;
    if (ledgerPaidStudentIds?.has(studentId)) return;
    const nextManual = !prevEntry.feePaid;
    const nextEntry = { ...prevEntry, feePaid: nextManual };
    setEntries((prev) => prev.map((e) => (e.studentId === studentId ? nextEntry : e)));

    if (dbMode && persistedContest && organizationId && isValidEventContestUuid(studentId)) {
      void persistEntryToDb(nextEntry, { feePaidManual: nextManual }).catch((err) => {
        setEntries((prev) => prev.map((e) => (e.studentId === studentId ? prevEntry : e)));
        onNotify?.(err instanceof Error ? err.message : '수납 확인 저장에 실패했습니다.', 'error');
      });
    } else {
      saveRecitalQuickEntry(event.id, nextEntry, STORAGE_KEY_RECITAL_BOARD_PREFIX, organizationId);
    }
  };

  const handleImportLegacy = async () => {
    if (!dbMode || !organizationId || legacyItems.length === 0 || isImporting) return;
    setIsImporting(true);
    try {
      const result = await EventContestRepository.importLocalBoardEntries({
        organizationId,
        sourceEventId: event.id,
        entries: legacyItems,
        overwrite: false,
      });
      if (persistedContest) {
        const refreshed = await EventContestRepository.listEntries(organizationId, persistedContest.id);
        setEntries(
          mergeDbEntriesWithStudents({
            students,
            knownParticipantIds: event.participantIds || [],
            dbEntries: refreshed,
          })
        );
        setImportableLegacyCount(countImportableLegacyEntries(legacyItems, refreshed));
      } else {
        setImportableLegacyCount(0);
      }
      onNotify?.(
        `로컬 데이터 가져오기 완료: 신규 ${result.createdCount}건 반영 · 기존 유지 ${result.skippedCount}건`,
        result.createdCount > 0 ? 'success' : 'info'
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '로컬 데이터 가져오기에 실패했습니다.', 'error');
    } finally {
      setIsImporting(false);
    }
  };

  const handleSyncToEvent = async () => {
    if (isSyncing) return;
    await flushAllPendingPieces();
    const participatingIds = entries
      .filter((e) => e.status === 'participating')
      .map((e) => e.studentId);

    if (dbMode && organizationId && isValidEventContestUuid(event.id)) {
      setIsSyncing(true);
      try {
        const result = await EventContestRepository.syncParticipants({
          organizationId,
          sourceEventId: event.id,
          participatingCustomerIds: participatingIds.filter(isValidEventContestUuid),
          scopedCustomerIds: isScoped && scopedCustomerIds
            ? scopedCustomerIds.filter(isValidEventContestUuid)
            : null,
        });
        if (persistedContest) {
          const refreshed = await EventContestRepository.listEntries(organizationId, persistedContest.id);
          setEntries(
            mergeDbEntriesWithStudents({
              students,
              knownParticipantIds: result.participantIds,
              dbEntries: refreshed,
            })
          );
        }
        skipNextReloadIdsRef.current = result.participantIds.slice().sort().join(',');
        onSyncParticipants(result.participantIds);
        setHasUnsyncedChanges(false);
      } catch (err) {
        onNotify?.(err instanceof Error ? err.message : '행사 동기화에 실패했습니다.', 'error');
      } finally {
        setIsSyncing(false);
      }
      return;
    }

    onSyncParticipants(participatingIds);
    setHasUnsyncedChanges(false);
  };

  const handleSaveAwardModal = async (payload: {
    entryOrder: number;
    scoreDetails: Record<string, number>;
    finalScore: number;
    awardTitle: string;
    certificateIssued: boolean;
    hasScores: boolean;
    feeNote: string;
    participationMemo: string;
  }) => {
    if (!editingEntry || isSavingModal) return;
    const target = entries.find((e) => e.studentId === editingEntry.studentId);
    if (!target) return;

    setIsSavingModal(true);
    try {
      if (dbMode && persistedContest && organizationId && isValidEventContestUuid(target.studentId)) {
        const saved = await persistEntryToDb(target, {
          dbStatus: payload.hasScores ? 'performed' : undefined,
          scoreDetails: payload.scoreDetails,
          finalScore: payload.finalScore,
          awardTitle: payload.awardTitle,
          certificateIssued: payload.certificateIssued,
          feeNote: payload.feeNote,
          participationMemo: payload.participationMemo,
        });
        const orderChanged = payload.entryOrder !== (target.entryOrder ?? editingEntry.contestEntry.entryOrder);
        if (orderChanged && saved?.id) {
          const currentDbEntries = await EventContestRepository.listEntries(organizationId, persistedContest.id);
          const orderedIds = computeReorderedEntryIds(
            currentDbEntries.map((r) => ({ id: r.id, entryOrder: r.entryOrder })),
            saved.id,
            payload.entryOrder
          );
          await EventContestRepository.reorderEntries({
            organizationId,
            contestId: persistedContest.id,
            orderedEntryIds: orderedIds,
          });
          const reordered = await EventContestRepository.listEntries(organizationId, persistedContest.id);
          setEntries(
            mergeDbEntriesWithStudents({
              students,
              knownParticipantIds: event.participantIds || [],
              dbEntries: reordered,
            })
          );
        }
      } else {
        setEntries((prev) =>
          prev.map((row) =>
            row.studentId === target.studentId
              ? {
                  ...row,
                  entryOrder: payload.entryOrder,
                  scoreDetails: payload.scoreDetails,
                  finalScore: payload.finalScore,
                  awardTitle: payload.awardTitle || null,
                  certificateIssued: payload.certificateIssued,
                  feeNote: payload.feeNote || null,
                  participationMemo: payload.participationMemo || null,
                }
              : row
          )
        );
      }
      onNotify?.(`${target.studentName} 심사·수상·순번 정보가 저장되었습니다.`, 'success');
      setEditingEntry(null);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '심사 정보 저장에 실패했습니다.', 'error');
    } finally {
      setIsSavingModal(false);
    }
  };

  const handleCopyCueSheetClick = () => {
    if (!onCopyCueSheet) return;
    const text = assembleContestCueSheet(contestModel, contestEntries);
    onCopyCueSheet(text);
  };

  return (
    <div className={`bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden ${className}`}>
      <div className="p-3 sm:px-5 sm:pt-4 pb-0 space-y-2">
        {dbMode ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-800">
            <span className="flex items-center gap-1.5 font-semibold">
              <Database className="w-3.5 h-3.5" />
              클라우드 자동 저장 연결됨
            </span>
            <StatusBadge status="success" size="sm">실시간 동기화</StatusBadge>
          </div>
        ) : (
          <LocalStorageNoticeBanner
            featureName={
              dbError
                ? `1터치 참가 취합 보드 (클라우드 연결 지연으로 임시 저장 중: ${dbError})`
                : '1터치 참가 취합 보드(곡명·상태·납부 체크)'
            }
          />
        )}

        {dbMode && importableLegacyCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <span className="font-semibold">
              기존 로컬 입력 데이터 {importableLegacyCount}건이 감지되었습니다. (기존 DB 값은 덮어쓰지 않으며, 로컬 백업은 자동 삭제되지 않습니다.)
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isImporting}
              onClick={() => void handleImportLegacy()}
              leftIcon={<Upload className="w-3.5 h-3.5" />}
            >
              {isImporting ? '가져오는 중...' : `기존 데이터 ${importableLegacyCount}건 가져오기`}
            </Button>
          </div>
        )}
      </div>

      <EventQuickBoardSummary
        customerWord={customerWord}
        entries={entries}
        stats={stats}
        contestModel={contestModel}
        contestEntries={contestEntries}
        filter={filter}
        onFilterChange={setFilter}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        hasUnsyncedChanges={hasUnsyncedChanges}
        isSyncing={isSyncing}
        onSyncToEvent={() => void handleSyncToEvent()}
        onOpenNoticeModal={onOpenNoticeModal}
        onCopyCueSheet={onCopyCueSheet}
        onCopyCueSheetClick={handleCopyCueSheetClick}
        onBatchPrintAwards={onBatchPrintAwards}
        onExportAchievements={onExportAchievements}
      />

      {/* 곡/레퍼토리 자동완성 목록 (자유 입력 허용) */}
      {repertoireOptions && repertoireOptions.length > 0 && (
        <datalist id={repertoireListId}>
          {repertoireOptions.map((opt) => (
            <option
              key={opt.id}
              value={opt.subtitle ? `${opt.subtitle} - ${opt.title}` : opt.title}
            >
              {opt.category ? `[${opt.category}]` : ''}
            </option>
          ))}
        </datalist>
      )}

      {/* 고객 취합 리스트 */}
      <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            해당 조건의 {customerWord}이 없습니다.
          </div>
        ) : (
          filtered.map((entry) => {
            const contestEntry =
              entry.status === 'participating'
                ? contestEntries.find((c) => c.participantId === entry.studentId)
                : undefined;
            return (
              <EventQuickBoardRow
                key={entry.studentId}
                eventId={event.id}
                entry={entry}
                contestModel={contestModel}
                contestEntry={contestEntry}
                dbMode={dbMode}
                repertoireListId={repertoireListId}
                repertoireOptions={repertoireOptions}
                videoStudentIds={videoStudentIds}
                exportedEntryKeys={exportedEntryKeys}
                ledgerPaidStudentIds={ledgerPaidStudentIds}
                onStatusChange={handleStatusChange}
                onPieceChange={handlePieceChange}
                onPieceBlur={handlePieceBlur}
                onFeePaidToggle={handleFeePaidToggle}
                onCopyPendingNotice={onCopyPendingNotice}
                onEditEntry={setEditingEntry}
                onPreviewAward={onPreviewAward}
              />
            );
          })
        )}
      </div>

      <EventEntryAwardModal
        isOpen={Boolean(editingEntry)}
        entry={editingEntry?.contestEntry ?? null}
        feeNote={editingEntry?.feeNote}
        participationMemo={editingEntry?.participationMemo}
        isSaving={isSavingModal}
        onClose={() => setEditingEntry(null)}
        onSave={handleSaveAwardModal}
      />
    </div>
  );
};
