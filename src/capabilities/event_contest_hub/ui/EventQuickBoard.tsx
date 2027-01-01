import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import React, { useState, useMemo, useEffect } from 'react';
import { LocalStorageNoticeBanner } from '@/shared/components';
import {
  RecitalQuickEntry,
  RecitalStatus,
  RECITAL_STATUS_LABELS,
  STORAGE_KEY_RECITAL_BOARD_PREFIX,
  calculateRecitalBoardStats,
  buildRecitalQuickEntries,
  saveRecitalQuickEntry,
  filterRecitalEntries,
  buildContestFromAcademyEvent,
  buildContestEntriesFromQuickEntries,
} from './eventQuickBoardHelpers';
import {
  assembleContestCueSheet,
  type ContestEntry,
  type EventContest,
} from '../domain/eventContestEngine';
import {
  buildAchievementExportKey,
  type EventRepertoireOption,
} from '../domain/eventNoticeAndAwardHelpers';
import type { AcademyEvent } from '@/core/events';
import { useTerminology } from '@/core/terminology';
import {
  CheckCircle2,
  HelpCircle,
  XCircle,
  Users,
  Search,
  Sparkles,
  RefreshCw,
  Coins,
  Music,
  ClipboardCopy,
  Award,
  Printer,
  MessageSquareText,
  Send,
  Video,
} from 'lucide-react';

export interface EventQuickBoardProps {
  event: AcademyEvent;
  organizationId?: string | null;
  venueName?: string;
  students: Array<{ id: string; name: string; grade?: string; level?: string }>;
  repertoireOptions?: EventRepertoireOption[];
  videoStudentIds?: ReadonlySet<string>;
  exportedEntryKeys?: ReadonlySet<string>;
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
  repertoireOptions,
  videoStudentIds,
  exportedEntryKeys,
  onSyncParticipants,
  onCopyCueSheet,
  onCopyPendingNotice,
  onOpenNoticeModal,
  onPreviewAward,
  onBatchPrintAwards,
  onExportAchievements,
  className = '',
}) => {
  const [entries, setEntries] = useState<RecitalQuickEntry[]>([]);
  const { t } = useTerminology();
  const customerWord = t('customer.singular', '고객');
  const [filter, setFilter] = useState<'all' | RecitalStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState(false);
  const repertoireListId = `repertoire-options-${event.id}`;

  const participantIdsKey = (event.participantIds || []).slice().sort().join(',');
  const studentIdsKey = students.map((s) => s.id).sort().join(',');

  // 행사 ID / 조직 / 참가자 ID 집합이 실제로 바뀔 때만 초기화 (불필요한 리셋 방지)
  useEffect(() => {
    const initial = buildRecitalQuickEntries(
      event.id,
      students,
      event.participantIds || [],
      STORAGE_KEY_RECITAL_BOARD_PREFIX,
      organizationId
    );
    setEntries(initial);
    setHasUnsyncedChanges(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id, organizationId, participantIdsKey, studentIdsKey]);

  const stats = useMemo(() => calculateRecitalBoardStats(entries), [entries]);

  const filtered = useMemo(
    () => filterRecitalEntries(entries, filter, searchQuery),
    [entries, filter, searchQuery]
  );

  const contestModel = useMemo(
    () => buildContestFromAcademyEvent(event, organizationId, venueName),
    [event, organizationId, venueName]
  );

  const contestEntries = useMemo(
    () => buildContestEntriesFromQuickEntries(event, entries, organizationId),
    [event, entries, organizationId]
  );

  const handleStatusChange = (studentId: string, nextStatus: RecitalStatus) => {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.studentId === studentId) {
          const nextEntry = { ...e, status: nextStatus };
          saveRecitalQuickEntry(
            event.id,
            nextEntry,
            STORAGE_KEY_RECITAL_BOARD_PREFIX,
            organizationId
          );
          return nextEntry;
        }
        return e;
      })
    );
    setHasUnsyncedChanges(true);
  };

  const handlePieceChange = (studentId: string, pieceTitle: string) => {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.studentId === studentId) {
          const nextEntry = { ...e, pieceTitle };
          saveRecitalQuickEntry(
            event.id,
            nextEntry,
            STORAGE_KEY_RECITAL_BOARD_PREFIX,
            organizationId
          );
          return nextEntry;
        }
        return e;
      })
    );
  };

  const handleFeePaidToggle = (studentId: string) => {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.studentId === studentId) {
          const nextEntry = { ...e, feePaid: !e.feePaid };
          saveRecitalQuickEntry(
            event.id,
            nextEntry,
            STORAGE_KEY_RECITAL_BOARD_PREFIX,
            organizationId
          );
          return nextEntry;
        }
        return e;
      })
    );
  };

  const handleSyncToEvent = () => {
    const participatingIds = entries
      .filter((e) => e.status === 'participating')
      .map((e) => e.studentId);
    onSyncParticipants(participatingIds);
    setHasUnsyncedChanges(false);
  };

  const handleCopyCueSheetClick = () => {
    if (!onCopyCueSheet) return;
    const text = assembleContestCueSheet(contestModel, contestEntries);
    onCopyCueSheet(text);
  };

  return (
    <div className={`bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden ${className}`}>
      <div className="p-3 sm:px-5 sm:pt-4 pb-0">
        <LocalStorageNoticeBanner featureName="1터치 참가 취합 보드(곡명·상태·납부 체크)" />
      </div>

      {/* 헤더 및 통계 요약 */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50 via-slate-50 to-white border-b border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-blue-500 text-white rounded-lg shadow-xs">
                <Sparkles className="w-4 h-4" />
              </span>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                실시간 1터치 참가 취합 보드
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              상담 시 원터치로 참가/고민중/불참을 분류하고 행사 공식 참가자 목록과 동기화합니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenNoticeModal && (
              <Button
                variant="outline"
                type="button"
                size="sm"
                onClick={() => onOpenNoticeModal(contestModel, contestEntries)}
                leftIcon={<MessageSquareText className="w-3.5 h-3.5" />}
                className="min-h-[40px] rounded-xl text-xs font-bold"
              >
                안내문 복사
              </Button>
            )}
            {onCopyCueSheet && contestEntries.length > 0 && (
              <Button
                variant="outline"
                type="button"
                size="sm"
                onClick={handleCopyCueSheetClick}
                leftIcon={<ClipboardCopy className="w-3.5 h-3.5" />}
                className="min-h-[40px] rounded-xl text-xs font-bold"
              >
                큐시트 복사
              </Button>
            )}
            {onBatchPrintAwards && contestEntries.length > 0 && (
              <Button
                variant="outline"
                type="button"
                size="sm"
                onClick={() => onBatchPrintAwards(contestModel, contestEntries)}
                leftIcon={<Printer className="w-3.5 h-3.5" />}
                className="min-h-[40px] rounded-xl text-xs font-bold"
              >
                상장 일괄 인쇄
              </Button>
            )}
            {onExportAchievements && stats.participatingCount > 0 && (
              <Button
                variant="outline"
                type="button"
                size="sm"
                onClick={() => onExportAchievements(entries)}
                leftIcon={<Send className="w-3.5 h-3.5" />}
                className="min-h-[40px] rounded-xl text-xs font-bold"
              >
                성취도 내보내기
              </Button>
            )}
            <Button
              variant="ghost"
              type="button"
              onClick={handleSyncToEvent}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-xs ${
                hasUnsyncedChanges
                  ? 'bg-blue-500 hover:bg-blue-600 text-white ring-2 ring-slate-300'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              참가 확정자({stats.participatingCount}명) 행사 동기화
            </Button>
          </div>
        </div>

        {/* 참가율 프로그레스 & 4대 통계 칩 */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-800" />
              전체 {customerWord} 참가 신청률
            </span>
            <span className="font-black text-slate-700 text-sm tabular-nums">
              {stats.participationRate}%{' '}
              <span className="text-xs font-normal text-slate-500">
                ({stats.participatingCount}/{stats.totalCount}명 확정)
              </span>
            </span>
          </div>
          <div className="h-2.5 bg-slate-200/70 rounded-full overflow-hidden flex">
            <div
              className="bg-emerald-500 transition-all duration-300"
              style={{ width: `${(stats.participatingCount / (stats.totalCount || 1)) * 100}%` }}
              title={`참가 확정: ${stats.participatingCount}명`}
            />
            <div
              className="bg-amber-400 transition-all duration-300"
              style={{ width: `${(stats.pendingCount / (stats.totalCount || 1)) * 100}%` }}
              title={`고민 중: ${stats.pendingCount}명`}
            />
            <div
              className="bg-slate-300 transition-all duration-300"
              style={{ width: `${(stats.declinedCount / (stats.totalCount || 1)) * 100}%` }}
              title={`불참: ${stats.declinedCount}명`}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 tabular-nums">
            <div className="p-2 rounded-xl bg-white/80 border border-emerald-100 flex items-center justify-between">
              <span className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                참가 확정
              </span>
              <span className="text-xs font-black text-emerald-700">{stats.participatingCount}명</span>
            </div>
            <div className="p-2 rounded-xl bg-white/80 border border-amber-100 flex items-center justify-between">
              <span className="text-[11px] text-amber-800 font-semibold flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
                고민 중
              </span>
              <span className="text-xs font-black text-amber-700">{stats.pendingCount}명</span>
            </div>
            <div className="p-2 rounded-xl bg-white/80 border border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-600 font-semibold flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5 text-slate-400" />
                불참
              </span>
              <span className="text-xs font-black text-slate-600">{stats.declinedCount}명</span>
            </div>
            <div className="p-2 rounded-xl bg-white/80 border border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-800 font-semibold flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-slate-800" />
                납부 체크
              </span>
              <span className="text-xs font-black text-slate-700">
                {stats.feePaidCount}/{stats.participatingCount}명
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 필터 탭 & 검색바 */}
      <div className="p-3 sm:px-5 sm:py-3 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          <Button
            variant="ghost"
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[34px] px-3 py-1 text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              filter === 'all'
                ? 'bg-blue-50 text-blue-700 border border-blue-200/80 shadow-2xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            전체 ({entries.length})
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() => setFilter('participating')}
            className={`min-h-[34px] px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${
              filter === 'participating'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            <span>🟢</span> 참가 ({stats.participatingCount})
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() => setFilter('pending')}
            className={`min-h-[34px] px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${
              filter === 'pending'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white text-amber-700 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            <span>🟡</span> 고민중 ({stats.pendingCount})
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() => setFilter('declined')}
            className={`min-h-[34px] px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${
              filter === 'declined'
                ? 'bg-slate-600 text-white shadow-xs'
                : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <span>⚪</span> <span>불참 ({stats.declinedCount})</span>
          </Button>
        </div>

        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`${customerWord}명, 곡명, 학년 검색...`}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:border-transparent"
          />
        </div>
      </div>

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
            const isParticipating = entry.status === 'participating';
            const contestEntry = isParticipating
              ? contestEntries.find((c) => c.participantId === entry.studentId)
              : undefined;
            const hasVideo = videoStudentIds?.has(entry.studentId) ?? false;
            const isExported =
              isParticipating &&
              (exportedEntryKeys?.has(
                buildAchievementExportKey(event.id, `${event.id}_${entry.studentId}`)
              ) ??
                false);
            return (
              <div
                key={entry.studentId}
                className={`p-3 sm:px-5 sm:py-3.5 transition-colors flex flex-col gap-2.5 ${
                  isParticipating ? 'bg-emerald-50/20 hover:bg-emerald-50/40' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900 truncate">{entry.studentName}</span>
                        {entry.grade && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                            {entry.grade}
                          </span>
                        )}
                        {entry.level && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-50 text-slate-800 border border-slate-200 font-medium">
                            {entry.level}
                          </span>
                        )}
                        {isParticipating && videoStudentIds && (
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-semibold border ${
                              hasVideo
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-50 text-slate-500 border-slate-200'
                            }`}
                          >
                            <Video className="w-3 h-3" />
                            {hasVideo ? '영상 등록' : '영상 미등록'}
                          </span>
                        )}
                        {isExported && (
                          <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-semibold border bg-blue-50 text-blue-700 border-blue-200">
                            이력 반영
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-block text-[10px] font-bold px-1.5 py-0.2 mt-1 rounded border ${
                          RECITAL_STATUS_LABELS[entry.status].badgeClass
                        }`}
                      >
                        {RECITAL_STATUS_LABELS[entry.status].icon} {RECITAL_STATUS_LABELS[entry.status].label}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => handleStatusChange(entry.studentId, 'participating')}
                      className={`min-h-[32px] px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                        entry.status === 'participating'
                          ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-700'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
                      }`}
                    >
                      🟢 참가
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => handleStatusChange(entry.studentId, 'pending')}
                      className={`min-h-[32px] px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                        entry.status === 'pending'
                          ? 'bg-amber-500 text-white shadow-xs ring-1 ring-amber-600'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-amber-50 hover:text-amber-700'
                      }`}
                    >
                      🟡 고민중
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => handleStatusChange(entry.studentId, 'declined')}
                      className={`min-h-[32px] px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                        entry.status === 'declined'
                          ? 'bg-slate-600 text-white shadow-xs'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      ⚪ 불참
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full min-w-0">
                  <div className="relative flex-1 min-w-0">
                    <Music className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      type="text"
                      list={repertoireOptions && repertoireOptions.length > 0 ? repertoireListId : undefined}
                      value={entry.pieceTitle}
                      onChange={(e) => handlePieceChange(entry.studentId, e.target.value)}
                      placeholder={
                        isParticipating
                          ? repertoireOptions && repertoireOptions.length > 0
                            ? '연주곡명 선택 또는 직접 입력'
                            : '연주곡명 입력 (예: 쇼팽 녹턴 9-2)'
                          : '희망곡 또는 비고'
                      }
                      className="w-full pl-7 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {entry.status === 'pending' && onCopyPendingNotice && (
                      <Button
                        variant="outline"
                        type="button"
                        size="sm"
                        onClick={() => onCopyPendingNotice(entry)}
                        leftIcon={<MessageSquareText className="w-3.5 h-3.5" />}
                        className="min-h-[32px] rounded-lg text-xs font-bold"
                      >
                        안내 복사
                      </Button>
                    )}
                    {onPreviewAward && contestEntry && (
                      <Button
                        variant="outline"
                        type="button"
                        size="sm"
                        onClick={() => onPreviewAward(contestModel, contestEntry)}
                        leftIcon={<Award className="w-3.5 h-3.5" />}
                        className="min-h-[32px] rounded-lg text-xs font-bold"
                      >
                        상장
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => handleFeePaidToggle(entry.studentId)}
                      disabled={!isParticipating}
                      className={`min-h-[32px] px-2.5 py-1 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 shrink-0 ${
                        !isParticipating
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                          : entry.feePaid
                          ? 'bg-blue-500 text-white shadow-xs ring-1 ring-blue-500'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-800'
                      }`}
                    >
                      <Coins className="w-3.5 h-3.5" />
                      {entry.feePaid ? '납부 체크됨' : '미납(로컬)'}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
