import React from 'react';
import { SummaryMetricCard } from '@/shared/components';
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
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <SummaryMetricCard
        label="이번달 교재 수납"
        value={formatCurrency(stats.monthlyPaidAmount)}
        variant="emerald"
        subtitle={`${currentYM}월 청구 ${formatCurrency(stats.monthlySaleAmount)} · 수납률 ${collectionRate}%`}
      />
      <SummaryMetricCard
        label="전체 교재비 미납액"
        value={formatCurrency(stats.totalUnpaidAmount)}
        variant="rose"
        subtitle={
          stats.unpaidStudentsCount > 0
            ? `미납 ${stats.unpaidStudentsCount}명 · 클릭 시 수납`
            : '전원 완납 완료'
        }
        onClick={stats.totalUnpaidAmount > 0 ? onUnpaidClick : undefined}
        className={stats.totalUnpaidAmount > 0 ? 'cursor-pointer hover:ring-2 hover:ring-rose-200 transition-all' : ''}
      />
      <SummaryMetricCard
        label="이번달 전달한 교재"
        value={`${stats.monthlyBooksSold}권`}
        variant="amber"
        subtitle="고객 전달 완료"
      />
      <SummaryMetricCard
        label="재고 부족 교재"
        value={`${stats.lowStockBooksCount}종`}
        variant={stats.lowStockBooksCount > 0 ? 'amber' : 'default'}
        subtitle={stats.lowStockBooksCount > 0 ? '클릭 시 발주 대상 확인' : '재고 상태 양호'}
        onClick={onLowStockClick}
        className={
          stats.lowStockBooksCount > 0
            ? 'ring-1 ring-amber-200 cursor-pointer hover:ring-2 hover:ring-amber-300 transition-all'
            : ''
        }
      />
    </div>
  );
};
