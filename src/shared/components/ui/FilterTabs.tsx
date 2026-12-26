import React, { useId } from 'react';
import { motion } from 'motion/react';

export interface FilterTabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface FilterTabsProps<T extends string> {
  tabs: FilterTabItem<T>[];
  active: T;
  onChange: (id: any) => void;
  activeClassName?: string;
  inactiveClassName?: string;
  /** 탭 버튼에 추가할 클래스 (예: min-h-[44px]) */
  className?: string;
}

export function FilterTabs<T extends string>({
  tabs,
  active,
  onChange,
  activeClassName = 'bg-blue-50 text-blue-700 border border-blue-200/80 shadow-2xs',
  inactiveClassName = 'bg-slate-100 text-slate-600 hover:bg-slate-200/80',
  className = '',
}: FilterTabsProps<T>) {
  const layoutId = useId();

  return (
    <div className="flex flex-wrap items-center gap-2 py-0.5">
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative shrink-0 min-h-[44px] lg:min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-[color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
              isActive ? 'text-blue-700' : inactiveClassName
            } ${className}`}
          >
            {isActive && (
              <motion.span
                layoutId={`filter-tab-${layoutId}`}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className={`absolute inset-0 rounded-xl ${activeClassName}`}
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">
              <span>{tab.label}</span>
              {tab.count !== undefined && <span className="ml-1 opacity-80">({tab.count})</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
