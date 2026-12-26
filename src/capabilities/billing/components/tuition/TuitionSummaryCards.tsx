import React from 'react';
import { Button } from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';
import { TuitionStats } from './tuitionViewTypes';

export type TuitionSummaryFilterType = 'all' | 'paid' | 'unpaid';

export interface TuitionSummaryCardsProps {
  selectedMonth: string;
  stats: TuitionStats;
  activeFilter?: TuitionSummaryFilterType;
  onFilterChange?: (filter: TuitionSummaryFilterType) => void;
}

export const TuitionSummaryCards: React.FC<TuitionSummaryCardsProps> = ({
  selectedMonth,
  stats,
  activeFilter = 'all',
  onFilterChange,
}) => {
  const isInteractive = Boolean(onFilterChange);

  const handleCardClick = (targetFilter: TuitionSummaryFilterType) => {
    if (!onFilterChange) return;
    if (activeFilter === targetFilter && targetFilter !== 'all') {
      onFilterChange('all');
    } else {
      onFilterChange(targetFilter);
    }
  };

  const chipClass = (active: boolean, tone: 'blue' | 'emerald' | 'rose') => {
    if (!active) {
      return 'border-transparent hover:bg-slate-50';
    }
    if (tone === 'rose') return 'bg-rose-50 border-rose-200 text-rose-800';
    if (tone === 'emerald') return 'bg-emerald-50 border-emerald-200 text-emerald-800';
    return 'bg-blue-50 border-blue-200 text-blue-700';
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 px-3.5 py-2 shadow-2xs flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs tabular-nums">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!isInteractive}
          onClick={() => handleCardClick('all')}
          className={`min-h-0 h-auto px-2.5 py-1 rounded-lg border transition-colors flex items-center gap-1.5 ${chipClass(
            isInteractive && activeFilter === 'all',
            'blue'
          )} ${isInteractive ? 'cursor-pointer' : 'cursor-default'}`}
        >
          <span className="text-slate-500 font-medium">{selectedMonth} 청구</span>
          <strong className="text-slate-900 font-bold text-sm">
            {formatCurrency(stats.totalBilled)}
          </strong>
          <span className="text-[11px] text-slate-400">({stats.totalCount}건)</span>
        </Button>

        <span className="text-slate-200 hidden sm:inline">|</span>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!isInteractive}
          onClick={() => handleCardClick('paid')}
          className={`min-h-0 h-auto px-2.5 py-1 rounded-lg border transition-colors flex items-center gap-1.5 ${chipClass(
            isInteractive && activeFilter === 'paid',
            'emerald'
          )} ${isInteractive ? 'cursor-pointer' : 'cursor-default'}`}
        >
          <span className="text-slate-500 font-medium">수납 완료</span>
          <strong className="text-emerald-600 font-bold text-sm">
            {formatCurrency(stats.totalPaid)}
          </strong>
        </Button>

        <span className="text-slate-200 hidden sm:inline">|</span>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!isInteractive}
          onClick={() => handleCardClick('unpaid')}
          className={`min-h-0 h-auto px-2.5 py-1 rounded-lg border transition-colors flex items-center gap-1.5 ${chipClass(
            isInteractive && activeFilter === 'unpaid',
            'rose'
          )} ${isInteractive ? 'cursor-pointer' : 'cursor-default'}`}
        >
          <span className="text-slate-500 font-medium">미납</span>
          <strong className="text-slate-900 font-bold text-sm">
            {formatCurrency(stats.totalUnpaid)}
          </strong>
          <span className="text-[11px] font-semibold text-amber-700">({stats.unpaidCount}건)</span>
        </Button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[11px] text-slate-500 font-medium">수납률</span>
        <div className="w-20 bg-slate-100 h-1.5 rounded-full overflow-hidden">
          <div
            className="bg-blue-500 h-full rounded-full transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, stats.collectionRate))}%` }}
          />
        </div>
        <strong className="text-xs font-bold text-blue-600">{stats.collectionRate}%</strong>
      </div>
    </div>
  );
};
