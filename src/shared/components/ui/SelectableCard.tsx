import React from 'react';
import { Check } from 'lucide-react';

export interface SelectableCardProps {
  checked: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  indicatorShape?: 'checkbox' | 'radio';
  className?: string;
}

/**
 * 체크박스·라디오 선택용 카드 공통 프리미티브.
 * 우측 끝 선택 인디케이터 정렬을 내장해 Button 내부 span 우회 클래스 없이 사용합니다.
 */
export const SelectableCard: React.FC<SelectableCardProps> = ({
  checked,
  onToggle,
  children,
  disabled = false,
  indicatorShape = 'checkbox',
  className = '',
}) => {
  return (
    <button
      type="button"
      role={indicatorShape === 'radio' ? 'radio' : 'checkbox'}
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        checked
          ? 'bg-slate-900/5 border-slate-900 ring-1 ring-slate-900/15'
          : 'bg-white border-slate-200 hover:bg-slate-50'
      } ${className}`}
    >
      <div className="min-w-0 flex-1">{children}</div>
      <span
        aria-hidden="true"
        className={`w-5 h-5 border flex items-center justify-center shrink-0 transition-colors ${
          indicatorShape === 'radio' ? 'rounded-full' : 'rounded-md'
        } ${
          checked
            ? 'bg-slate-900 border-slate-900 text-white'
            : 'bg-white border-slate-300'
        }`}
      >
        {checked &&
          (indicatorShape === 'radio' ? (
            <span className="w-2 h-2 rounded-full bg-white" />
          ) : (
            <Check className="w-3.5 h-3.5" />
          ))}
      </span>
    </button>
  );
};
