import React from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Coins,
  HelpCircle,
  MessageSquareText,
  Printer,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import type { RecitalQuickEntry, RecitalStatus } from './eventQuickBoardHelpers';
import type { ContestEntry, EventContest } from '../domain/eventContestEngine';

export interface EventQuickBoardStats {
  totalCount: number;
  participatingCount: number;
  pendingCount: number;
  declinedCount: number;
  feePaidCount: number;
  participationRate: number;
}

interface EventQuickBoardSummaryProps {
  customerWord: string;
  entries: RecitalQuickEntry[];
  stats: EventQuickBoardStats;
  contestModel: EventContest;
  contestEntries: ContestEntry[];
  filter: 'all' | RecitalStatus;
  onFilterChange: (next: 'all' | RecitalStatus) => void;
  searchQuery: string;
  onSearchQueryChange: (next: string) => void;
  hasUnsyncedChanges: boolean;
  isSyncing: boolean;
  onSyncToEvent: () => void;
  onOpenNoticeModal?: (contest: EventContest, entries: ContestEntry[]) => void;
  onCopyCueSheet?: (text: string) => void;
  onCopyCueSheetClick: () => void;
  onBatchPrintAwards?: (contest: EventContest, entries: ContestEntry[]) => void;
  onExportAchievements?: (entries: RecitalQuickEntry[]) => void;
}

export const EventQuickBoardSummary: React.FC<EventQuickBoardSummaryProps> = ({
  customerWord,
  entries,
  stats,
  contestModel,
  contestEntries,
  filter,
  onFilterChange,
  searchQuery,
  onSearchQueryChange,
  hasUnsyncedChanges,
  isSyncing,
  onSyncToEvent,
  onOpenNoticeModal,
  onCopyCueSheet,
  onCopyCueSheetClick,
  onBatchPrintAwards,
  onExportAchievements,
}) => {
  return (
    <>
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
                onClick={onCopyCueSheetClick}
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
              disabled={isSyncing}
              onClick={onSyncToEvent}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-xs ${
                hasUnsyncedChanges
                  ? 'bg-blue-500 hover:bg-blue-600 text-white ring-2 ring-slate-300'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {isSyncing ? '동기화 중...' : `참가 확정자(${stats.participatingCount}명) 행사 동기화`}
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
                납부 확인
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
            onClick={() => onFilterChange('all')}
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
            onClick={() => onFilterChange('participating')}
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
            onClick={() => onFilterChange('pending')}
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
            onClick={() => onFilterChange('declined')}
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
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={`${customerWord}명, 곡명, 학년 검색...`}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:border-transparent"
          />
        </div>
      </div>
    </>
  );
};
