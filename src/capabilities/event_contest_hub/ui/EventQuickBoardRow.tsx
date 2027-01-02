import React from 'react';
import {
  Award,
  Coins,
  MessageSquareText,
  Music,
  SlidersHorizontal,
  Video,
} from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { StatusBadge } from '@/shared/components/ui';
import {
  RECITAL_STATUS_LABELS,
  type RecitalQuickEntry,
  type RecitalStatus,
} from './eventQuickBoardHelpers';
import { resolveEventFeePaymentState } from '../data/eventContestRepository';
import type { ContestEntry, EventContest } from '../domain/eventContestEngine';
import {
  buildAchievementExportKey,
  type EventRepertoireOption,
} from '../domain/eventNoticeAndAwardHelpers';

export interface BoardRowEntry extends RecitalQuickEntry {
  dbEntryId?: string;
  entryOrder?: number;
  scoreDetails?: Record<string, number>;
  finalScore?: number;
  awardTitle?: string | null;
  certificateIssued?: boolean;
  feeNote?: string | null;
  participationMemo?: string | null;
}

interface EventQuickBoardRowProps {
  eventId: string;
  entry: BoardRowEntry;
  contestModel: EventContest;
  contestEntry?: ContestEntry;
  dbMode: boolean;
  repertoireListId: string;
  repertoireOptions?: EventRepertoireOption[];
  videoStudentIds?: ReadonlySet<string>;
  exportedEntryKeys?: ReadonlySet<string>;
  ledgerPaidStudentIds?: ReadonlySet<string>;
  onStatusChange: (studentId: string, status: RecitalStatus) => void;
  onPieceChange: (studentId: string, pieceTitle: string) => void;
  onPieceBlur: (studentId: string) => void;
  onFeePaidToggle: (studentId: string) => void;
  onCopyPendingNotice?: (entry: RecitalQuickEntry) => void;
  onEditEntry: (payload: {
    studentId: string;
    contestEntry: ContestEntry;
    feeNote?: string | null;
    participationMemo?: string | null;
  }) => void;
  onPreviewAward?: (contest: EventContest, entry: ContestEntry) => void;
}

export const EventQuickBoardRow: React.FC<EventQuickBoardRowProps> = ({
  eventId,
  entry,
  contestModel,
  contestEntry,
  dbMode,
  repertoireListId,
  repertoireOptions,
  videoStudentIds,
  exportedEntryKeys,
  ledgerPaidStudentIds,
  onStatusChange,
  onPieceChange,
  onPieceBlur,
  onFeePaidToggle,
  onCopyPendingNotice,
  onEditEntry,
  onPreviewAward,
}) => {
  const isParticipating = entry.status === 'participating';
  const hasVideo = videoStudentIds?.has(entry.studentId) ?? false;
  const entryKeyId = entry.dbEntryId || `${eventId}_${entry.studentId}`;
  const isExported =
    isParticipating &&
    (exportedEntryKeys?.has(buildAchievementExportKey(eventId, entryKeyId)) ??
      exportedEntryKeys?.has(buildAchievementExportKey(eventId, `${eventId}_${entry.studentId}`)) ??
      false);
  const feeState = resolveEventFeePaymentState({
    ledgerPaid: Boolean(ledgerPaidStudentIds?.has(entry.studentId)),
    feePaidManual: entry.feePaid,
  });

  return (
    <div
      className={`p-3 sm:px-5 sm:py-3.5 transition-colors flex flex-col gap-2.5 ${
        isParticipating ? 'bg-emerald-50/20 hover:bg-emerald-50/40' : 'hover:bg-slate-50/70'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {isParticipating && contestEntry && (
                <StatusBadge status="info" size="sm">
                  No.{String(contestEntry.entryOrder).padStart(2, '0')}
                </StatusBadge>
              )}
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
                <StatusBadge status="info" size="sm">이력 반영</StatusBadge>
              )}
              {typeof entry.finalScore === 'number' && entry.finalScore > 0 && (
                <StatusBadge status="warning" size="sm">
                  {entry.finalScore}점{entry.awardTitle ? ` · ${entry.awardTitle}` : ''}
                </StatusBadge>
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
            onClick={() => onStatusChange(entry.studentId, 'participating')}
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
            onClick={() => onStatusChange(entry.studentId, 'pending')}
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
            onClick={() => onStatusChange(entry.studentId, 'declined')}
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
            onChange={(e) => onPieceChange(entry.studentId, e.target.value)}
            onBlur={() => onPieceBlur(entry.studentId)}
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

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
          {contestEntry && (
            <Button
              variant="outline"
              type="button"
              size="sm"
              onClick={() =>
                onEditEntry({
                  studentId: entry.studentId,
                  contestEntry,
                  feeNote: entry.feeNote,
                  participationMemo: entry.participationMemo,
                })
              }
              leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
              className="min-h-[32px] rounded-lg text-xs font-bold"
            >
              심사·순번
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
          {feeState === 'ledger_paid' ? (
            <StatusBadge status="success" size="sm">
              <Coins className="w-3 h-3" /> 수납 완료(원장)
            </StatusBadge>
          ) : (
            <>
              <Button
                variant="ghost"
                type="button"
                onClick={() => onFeePaidToggle(entry.studentId)}
                disabled={!isParticipating}
                className={`min-h-[32px] px-2.5 py-1 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 shrink-0 ${
                  !isParticipating
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                    : feeState === 'manual_paid'
                    ? 'bg-amber-500 text-white shadow-xs ring-1 ring-amber-600'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <Coins className="w-3.5 h-3.5" />
                {feeState === 'manual_paid'
                  ? '수동 확인(원장 미연동)'
                  : dbMode
                  ? '미납'
                  : '미납(로컬)'}
              </Button>
              {feeState === 'manual_paid' && entry.feeNote?.trim() && (
                <StatusBadge
                  status="warning"
                  size="sm"
                  className="max-w-[160px] truncate"
                >
                  {entry.feeNote}
                </StatusBadge>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
