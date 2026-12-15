import React, { useState, type FC, type ReactNode } from 'react';
import { Zap, ChevronRight } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { Modal } from '@/shared/components/ui/Modal';

export interface QuickActionItemConfig {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  icon: ReactNode;
  themeBgClass: string;
}

export interface QuickActionBottomSheetProps {
  actions: readonly QuickActionItemConfig[];
  onSelectAction: (actionId: string) => void;
  fabLabel?: string;
  sheetTitle?: string;
  sheetSubtitle?: string;
  extraModal?: ReactNode;
}

export const QuickActionBottomSheet: FC<QuickActionBottomSheetProps> = ({
  actions,
  onSelectAction,
  fabLabel = '자주 쓰는 업무',
  sheetTitle = '자주 쓰는 업무 (한 손 바로가기)',
  sheetSubtitle = '모바일에서도 엄지손가락 1탭으로 핵심 업무 처리',
  extraModal,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleActionClick = (actionId: string) => {
    setIsOpen(false);
    onSelectAction(actionId);
  };

  return (
    <>
      <aside aria-label="모바일 바로 처리 액션" className="lg:hidden fixed bottom-18 right-3 sm:right-5 z-40">
        <Button
          type="button"
          variant="primary"
          onClick={() => setIsOpen(true)}
          aria-label={`${fabLabel} 열기`}
          className="group min-h-[48px] px-3.5 py-2.5 rounded-full bg-gradient-to-r from-slate-800 via-slate-850 to-slate-950 text-white font-black text-xs shadow-xl shadow-slate-900/30 active:scale-95 transition-all flex items-center gap-1.5 border border-slate-300 ring-4 ring-slate-900"
        >
          <div className="relative">
            <Zap className="w-4 h-4 fill-amber-300 text-amber-300 animate-pulse" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500" />
          </div>
          <span className="tracking-tight">{fabLabel}</span>
        </Button>
      </aside>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={sheetTitle}
        description={sheetSubtitle}
        maxWidth="md"
      >
        <div className="space-y-2.5 pt-1">
          {actions.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant="ghost"
              onClick={() => handleActionClick(item.id)}
              className="w-full h-auto justify-between text-left p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100/90 active:bg-slate-50 border border-slate-200/80 hover:border-slate-200 transition-all gap-3 min-h-[58px] group shadow-2xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border shadow-2xs ${item.themeBgClass}`}
                >
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-900 group-hover:text-slate-800 transition-colors">
                      {item.title}
                    </span>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-slate-900 text-white">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-800 group-hover:translate-x-0.5 transition-all shrink-0" />
            </Button>
          ))}
        </div>
      </Modal>

      {extraModal}
    </>
  );
};
