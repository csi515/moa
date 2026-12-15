import React, { useMemo, useState, type FC } from 'react';
import {
  Zap,
  UserPlus,
  CheckCircle2,
  CreditCard,
  Piano,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { StudentFormModal } from '@/capabilities/roster';
import {
  QuickActionBottomSheet,
  type QuickActionItemConfig,
} from '@/shared/components/quickAction';
import {
  PIANO_QUICK_ACTIONS,
  resolveQuickActionBehavior,
  type QuickActionId,
} from './pianoQuickActionHelpers';

function renderPianoActionIcon(type: string) {
  switch (type) {
    case 'user_plus':
      return <UserPlus className="w-5 h-5 text-slate-800" />;
    case 'check_circle':
      return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
    case 'credit_card':
      return <CreditCard className="w-5 h-5 text-violet-600" />;
    case 'piano':
      return <Piano className="w-5 h-5 text-amber-600" />;
    default:
      return <Zap className="w-5 h-5 text-slate-800" />;
  }
}

function resolveThemeBg(color: string): string {
  switch (color) {
    case 'indigo':
      return 'bg-slate-50 border-slate-200 text-slate-700';
    case 'emerald':
      return 'bg-emerald-50 border-emerald-100 text-emerald-700';
    case 'violet':
      return 'bg-violet-50 border-violet-100 text-violet-700';
    case 'amber':
      return 'bg-amber-50 border-amber-100 text-amber-700';
    default:
      return 'bg-slate-50 border-slate-100 text-slate-700';
  }
}

export const PianoQuickActionBottomSheet: FC = () => {
  const { setActiveTab, showToast } = useApp();
  const [showStudentForm, setShowStudentForm] = useState(false);

  const actions = useMemo<QuickActionItemConfig[]>(
    () =>
      PIANO_QUICK_ACTIONS.map((item) => ({
        id: item.id,
        title: item.title,
        subtitle: item.subtitle,
        badge: item.badge,
        icon: renderPianoActionIcon(item.iconType),
        themeBgClass: resolveThemeBg(item.themeColor),
      })),
    []
  );

  const handleSelectAction = (actionId: string) => {
    const behavior = resolveQuickActionBehavior(actionId as QuickActionId);
    if (behavior.openStudentForm) {
      setShowStudentForm(true);
    } else if (behavior.navTab) {
      setActiveTab(behavior.navTab as Parameters<typeof setActiveTab>[0]);
    }
  };

  return (
    <QuickActionBottomSheet
      actions={actions}
      onSelectAction={handleSelectAction}
      sheetSubtitle="레슨 중에도 엄지손가락 1탭으로 핵심 업무 처리"
      extraModal={
        showStudentForm ? (
          <StudentFormModal
            isOpen={showStudentForm}
            onClose={() => setShowStudentForm(false)}
            onSaved={() => {
              setShowStudentForm(false);
              showToast('신규 원생이 성공적으로 등록되었습니다.', 'success');
            }}
          />
        ) : null
      }
    />
  );
};
