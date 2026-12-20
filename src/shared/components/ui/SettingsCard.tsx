import React, { type ReactNode } from 'react';

interface Props {
  title?: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** 설정/패널용 카드 컨테이너 */
export const SettingsCard: React.FC<Props> = ({ title, icon, action, children, className = '' }) => (
  <div
    className={`bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 space-y-3 ${className}`}
  >
    {(title || action) && (
      <div className="flex items-center justify-between gap-2">
        {title ? (
          <h3 className="font-bold text-base text-slate-900 flex items-center gap-2 min-w-0">
            {icon}
            <span className="truncate">{title}</span>
          </h3>
        ) : (
          <span />
        )}
        {action && <div className="shrink-0">{action}</div>}
      </div>
    )}
    {children}
  </div>
);
