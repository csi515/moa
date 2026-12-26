import React, { type ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

export interface DashboardGreetingCardProps {
  dateText?: string;
  title: string;
  summary?: ReactNode;
  actions?: ReactNode;
  className?: string;
  'data-testid'?: string;
}

/**
 * 업종 공통 대시보드 상단 인사 · 요약 · 빠른 액션 카드
 */
export const DashboardGreetingCard: React.FC<DashboardGreetingCardProps> = ({
  dateText,
  title,
  summary,
  actions,
  className,
  'data-testid': testId,
}) => {
  return (
    <section
      className={cn(
        'bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs',
        className
      )}
      data-testid={testId}
    >
      {dateText && <p className="text-xs text-slate-500 font-medium">{dateText}</p>}
      <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate mt-0.5">
        {title}
      </h2>
      {summary && (
        <div className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-snug tabular-nums">
          {summary}
        </div>
      )}
      {actions && <div className="flex flex-wrap items-center gap-2 mt-3.5">{actions}</div>}
    </section>
  );
};
