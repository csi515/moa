import React from 'react';
import { Button } from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';
import { TextbookStats } from '../textbookViewTypes';

interface TextbookSummaryCardsProps {
  stats: TextbookStats;
  currentYM: string;
  onLowStockClick: () => void;
  onUnpaidClick?: () => void;
}

export const TextbookSummaryCards: React.FC<TextbookSummaryCardsProps> = ({
  stats,
  currentYM,
  onLowStockClick,
  onUnpaidClick,
}) => {
  const collectionRate =
    stats.monthlySaleAmount > 0
      ? Math.round((stats.monthlyPaidAmount / stats.monthlySaleAmount) * 100)
      : 100;

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs tabular-nums">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 font-medium">{currentYM}월 수납</span>
          <strong className="text-emerald-600 font-bold text-sm">
            {formatCurrency(stats.monthlyPaidAmount)}
          </strong>
          <span className="text-[11px] text-slate-400">({collectionRate}%)</span>
        </div>

        <span className="text-slate-200 hidden sm:inline">|</span>

        {stats.totalUnpaidAmount > 0 && onUnpaidClick ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onUnpaidClick}
            className="min-h-0 h-auto px-1 py-0.5 flex items-center gap-1.5 hover:underline hover:bg-transparent"
          >
            <span className="text-slate-500 font-medium">미납액</span>
            <strong className="text-rose-600 font-bold text-sm">
              {formatCurrency(stats.totalUnpaidAmount)}
            </strong>
            <span className="text-[11px] text-rose-500">({stats.unpaidStudentsCount}명)</span>
          </Button>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">미납액</span>
            <strong className="text-slate-700 font-bold text-sm">
              {formatCurrency(stats.totalUnpaidAmount)}
            </strong>
          </div>
        )}

        <span className="text-slate-200 hidden sm:inline">|</span>

        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 font-medium">전달</span>
          <strong className="text-slate-900 font-bold text-sm">{stats.monthlyBooksSold}권</strong>
        </div>

        <span className="text-slate-200 hidden sm:inline">|</span>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onLowStockClick}
          className="min-h-0 h-auto px-1 py-0.5 flex items-center gap-1.5 hover:underline hover:bg-transparent"
        >
          <span className="text-slate-500 font-medium">재고 부족</span>
          <strong
            className={`font-bold text-sm ${
              stats.lowStockBooksCount > 0 ? 'text-amber-600' : 'text-slate-700'
            }`}
          >
            {stats.lowStockBooksCount}종
          </strong>
        </Button>
      </div>
    </div>
  );
};
