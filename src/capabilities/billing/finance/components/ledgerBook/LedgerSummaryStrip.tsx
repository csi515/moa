import React from 'react';
import { Lock, Unlock } from 'lucide-react';
import { formatCurrency } from '@/utils/formatters';
import { Button, StatusBadge } from '@/shared/components/ui';

export interface LedgerSummaryStripProps {
  selectedMonth: string;
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  totalCount: number;
  filteredCount: number;
  orgId?: string;
  isMonthLocked: boolean;
  isClosingBusy: boolean;
  onToggleMonthClosing: () => void;
}

/** 1줄 컴팩트 수입/지출/순수익 요약 및 월 마감 액션 스트립 */
export const LedgerSummaryStrip: React.FC<LedgerSummaryStripProps> = ({
  selectedMonth,
  totalIncome,
  totalExpense,
  netProfit,
  totalCount,
  filteredCount,
  orgId,
  isMonthLocked,
  isClosingBusy,
  onToggleMonthClosing,
}) => (
  <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs tabular-nums">
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
      <div className="flex items-center gap-1.5">
        <span className="text-slate-500 font-medium">{selectedMonth} 수입</span>
        <strong className="text-emerald-600 font-bold text-sm">
          +{formatCurrency(totalIncome)}
        </strong>
      </div>
      <span className="text-slate-200 hidden sm:inline">|</span>
      <div className="flex items-center gap-1.5">
        <span className="text-slate-500 font-medium">지출</span>
        <strong className="text-rose-600 font-bold text-sm">
          -{formatCurrency(totalExpense)}
        </strong>
      </div>
      <span className="text-slate-200 hidden sm:inline">|</span>
      <div className="flex items-center gap-1.5">
        <span className="text-slate-500 font-medium">순수익</span>
        <strong
          className={`font-extrabold text-sm ${
            netProfit >= 0 ? 'text-slate-900' : 'text-rose-600'
          }`}
        >
          {formatCurrency(netProfit)}
        </strong>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] text-slate-400 font-medium">
        전체 {totalCount}건 · 검색결과 {filteredCount}건
      </span>
      {orgId && (
        <div className="flex items-center gap-1.5">
          {isMonthLocked ? (
            <StatusBadge status="info" size="sm">
              {selectedMonth} 마감 완료
            </StatusBadge>
          ) : (
            <StatusBadge status="neutral" size="sm">
              작성 중
            </StatusBadge>
          )}
          <Button
            type="button"
            variant={isMonthLocked ? 'outline' : 'secondary'}
            size="sm"
            disabled={isClosingBusy}
            isLoading={isClosingBusy}
            onClick={onToggleMonthClosing}
            leftIcon={
              isMonthLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />
            }
            className="rounded-lg text-[11px] font-bold"
          >
            {isMonthLocked ? '마감 해제' : '월 마감 확정'}
          </Button>
        </div>
      )}
    </div>
  </div>
);
