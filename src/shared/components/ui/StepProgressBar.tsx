import React from 'react';
import { Check, type LucideIcon } from 'lucide-react';

export interface StepProgressItem {
  label: string;
  icon?: LucideIcon;
  stepNumber?: number;
}

export interface StepProgressBarProps {
  steps: readonly StepProgressItem[];
  /** 0-based 현재 단계 인덱스 */
  currentIndex: number;
  className?: string;
}

/**
 * 다단계 마법사(온보딩·사업장 등록 등)용 공통 스텝 프로그레스 바.
 */
export const StepProgressBar: React.FC<StepProgressBarProps> = ({
  steps,
  currentIndex,
  className = '',
}) => {
  return (
    <div
      className={`flex items-center gap-2 px-5 sm:px-6 py-3.5 border-b border-slate-100 bg-slate-50/70 ${className}`}
      role="list"
      aria-label="진행 단계"
    >
      {steps.map((step, i) => {
        const Icon = step.icon;
        const isActive = i === currentIndex;
        const isDone = i < currentIndex;
        const num = step.stepNumber ?? i + 1;

        return (
          <React.Fragment key={`${step.label}-${i}`}>
            <div
              role="listitem"
              aria-current={isActive ? 'step' : undefined}
              className={`flex items-center gap-1.5 text-xs font-bold shrink-0 ${
                isActive
                  ? 'text-slate-900'
                  : isDone
                    ? 'text-emerald-700'
                    : 'text-slate-400'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : isDone
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200/70 text-slate-500'
                }`}
              >
                {isDone ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                ) : Icon ? (
                  <Icon className="w-3.5 h-3.5" />
                ) : (
                  <span className="text-[11px] font-extrabold tabular-nums">{num}</span>
                )}
              </div>
              <span className="hidden sm:inline">{step.label}</span>
            </div>
            {i < steps.length - 1 && (
              <div
                aria-hidden="true"
                className={`flex-1 h-0.5 rounded-full mx-1 transition-colors ${
                  isDone ? 'bg-emerald-300' : 'bg-slate-200'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
