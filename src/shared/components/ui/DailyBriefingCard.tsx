import React, { type ReactNode } from 'react';
import { ArrowRight, BarChart2 } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

export interface DailyBriefingTile {
  id: string;
  label: string;
  icon?: ReactNode;
  value: ReactNode;
  caption?: ReactNode;
  onClick?: () => void;
}

export interface DailyBriefingCardProps {
  title?: string;
  icon?: ReactNode;
  summary?: ReactNode;
  items: DailyBriefingTile[];
  className?: string;
}

/**
 * 업종 공통 일일 운영 브리핑 카드
 * - 중첩 테두리 없이 배경 톤으로 타일을 구분하며, 클릭 타일은 시맨틱 button + Tier 1 피드백을 제공합니다.
 */
export const DailyBriefingCard: React.FC<DailyBriefingCardProps> = ({
  title = '오늘의 운영 현황',
  icon,
  summary,
  items,
  className,
}) => {
  const gridCols =
    items.length >= 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : items.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1';

  return (
    <div
      className={cn(
        'bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs transition-colors',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-slate-700 shrink-0">
            {icon ?? <BarChart2 className="w-4 h-4 text-slate-700" strokeWidth={1.5} />}
          </span>
          <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
            {title}
          </h3>
        </div>
        {summary && (
          <p className="text-xs text-slate-500 leading-snug font-medium line-clamp-2 sm:line-clamp-1 max-w-xl">
            {summary}
          </p>
        )}
      </div>

      {items.length > 0 && (
        <div className={cn('grid gap-2.5 sm:gap-3.5 pt-3.5', gridCols)}>
          {items.map((item) => {
            const tileClass =
              'w-full text-left bg-slate-50/80 rounded-xl p-3 sm:p-3.5 flex flex-col justify-between';
            const content = (
              <>
                <div>
                  <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
                    <span className="flex items-center gap-1.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.onClick && (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-transform"
                        strokeWidth={1.5}
                      />
                    )}
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                    {item.value}
                  </div>
                </div>
                {item.caption && (
                  <div className="text-xs text-slate-500 mt-2 font-medium truncate">
                    {item.caption}
                  </div>
                )}
              </>
            );

            if (item.onClick) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={cn(
                    tileClass,
                    'hover:bg-slate-100/80 cursor-pointer transition-[background-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 group'
                  )}
                >
                  {content}
                </button>
              );
            }

            return (
              <div key={item.id} className={tileClass}>
                {content}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
