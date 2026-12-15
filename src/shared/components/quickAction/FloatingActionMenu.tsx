import React, { useState, type ReactNode } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';

export interface FloatingActionMenuItem {
  id: string;
  label: string;
  icon: ReactNode;
  iconBgClass: string;
  onClick: () => void;
}

export interface FloatingActionMenuProps {
  items: readonly FloatingActionMenuItem[];
  className?: string;
  ariaLabel?: string;
}

/**
 * 범용 모바일 플로팅 액션 메뉴 (FAB) 셸
 */
export const FloatingActionMenu: React.FC<FloatingActionMenuProps> = ({
  items,
  className = '',
  ariaLabel = '빠른 작업 메뉴',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed top-0 left-0 w-screen h-screen bg-slate-900/30 backdrop-blur-2xs z-40 transition-opacity lg:hidden"
        />
      )}

      <div
        className={`fixed right-4 bottom-20 z-50 flex flex-col items-end gap-2.5 lg:hidden select-none ${className}`}
      >
        {isOpen && (
          <div className="flex flex-col items-end gap-2 animate-in fade-in slide-in-from-bottom-3 duration-200">
            {items.map((item) => (
              <Button
                key={item.id}
                type="button"
                variant="outline"
                onClick={() => {
                  item.onClick();
                  setIsOpen(false);
                }}
                className="h-auto flex items-center gap-2 pl-3.5 pr-2.5 py-2 rounded-full bg-white text-slate-800 shadow-lg border border-slate-200/90 hover:bg-slate-50 active:scale-95 transition-all"
              >
                <span className="text-xs font-bold">{item.label}</span>
                <span
                  className={`w-8 h-8 rounded-full text-white flex items-center justify-center shrink-0 ${item.iconBgClass}`}
                >
                  {item.icon}
                </span>
              </Button>
            ))}
          </div>
        )}

        <Button
          type="button"
          variant="primary"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={ariaLabel}
          className={`w-14 h-14 p-0 rounded-full shadow-xl flex items-center justify-center transition-all duration-200 ${
            isOpen
              ? 'bg-slate-800 text-white rotate-90'
              : 'bg-gradient-to-tr from-slate-800 to-slate-950 text-white hover:shadow-slate-900/30 active:scale-95'
          }`}
        >
          {isOpen ? <X className="w-6 h-6" /> : <Plus className="w-7 h-7" />}
        </Button>
      </div>
    </>
  );
};
