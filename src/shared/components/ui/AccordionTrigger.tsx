import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface AccordionTriggerProps {
  isOpen: boolean;
  onToggle: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  trailingLabel?: React.ReactNode;
  variant?: 'default' | 'dashed';
  ariaControls?: string;
  className?: string;
}

/**
 * 접이식 섹션 헤더 전용 공통 트리거.
 * Button의 중앙 정렬·높이 제약을 우회하지 않고 전체 너비 좌우 정렬을 제공합니다.
 */
export const AccordionTrigger: React.FC<AccordionTriggerProps> = ({
  isOpen,
  onToggle,
  title,
  subtitle,
  icon,
  trailingLabel,
  variant = 'default',
  ariaControls,
  className = '',
}) => {
  const variantClasses =
    variant === 'dashed'
      ? 'py-3 px-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 hover:bg-slate-100/70 hover:border-slate-300'
      : 'p-4 hover:bg-slate-50/80';

  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-controls={ariaControls}
      onClick={onToggle}
      className={`w-full flex items-center justify-between gap-3 text-left transition-all cursor-pointer group ${variantClasses} ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && <span className="shrink-0">{icon}</span>}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={variant === 'dashed' ? 'text-xs font-bold text-slate-950' : 'text-sm font-bold text-slate-800'}>
              {title}
            </span>
            {variant === 'default' && subtitle && (
              <span className="text-[11px] text-slate-400">{subtitle}</span>
            )}
          </div>
          {variant === 'dashed' && subtitle && (
            <p className="text-[11px] text-slate-600 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {trailingLabel && (
          <span className="text-xs font-semibold text-slate-800">{trailingLabel}</span>
        )}
        {variant === 'default' &&
          (isOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ))}
      </div>
    </button>
  );
};
