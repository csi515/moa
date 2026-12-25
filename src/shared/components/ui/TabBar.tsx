import React from 'react';

export interface TabBarItem<T extends string = string> {
  id: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  disabled?: boolean;
}

export interface TabBarProps<T extends string = string> {
  items: TabBarItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  className?: string;
}

/**
 * 상단 가로 탭 바 전용 공통 프리미티브.
 * Button variant 클래스 충돌 없이 활성/비활성 상태를 독립 제어합니다.
 */
export function TabBar<T extends string = string>({
  items,
  activeId,
  onChange,
  ariaLabel,
  className = '',
}: TabBarProps<T>) {
  return (
    <nav
      role="tablist"
      aria-label={ariaLabel}
      className={`flex items-center gap-1 px-4 py-2 border-b border-slate-200 bg-white overflow-x-auto shrink-0 scrollbar-none ${className}`}
    >
      {items.map((tab) => {
        const isActive = activeId === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            className={`min-h-0 h-8 py-1 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
              isActive
                ? 'bg-blue-50 text-blue-700 border border-blue-200/80 shadow-2xs'
                : 'bg-transparent text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge}
          </button>
        );
      })}
    </nav>
  );
}
