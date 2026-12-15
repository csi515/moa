import React, { useMemo } from 'react';
import { CheckSquare, Edit3, DoorOpen } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  FloatingActionMenu,
  type FloatingActionMenuItem,
} from '@/shared/components/quickAction';

interface PianoFloatingActionMenuProps {
  className?: string;
}

/**
 * 피아노 레슨실 순회 강사용 모바일 플로팅 액션 메뉴 (FAB)
 * - 공통 FloatingActionMenu(shared)에 피아노 탭 액션 매핑 주입
 */
export const PianoFloatingActionMenu: React.FC<PianoFloatingActionMenuProps> = ({
  className = '',
}) => {
  const { setActiveTab } = useApp();

  const items = useMemo<FloatingActionMenuItem[]>(
    () => [
      {
        id: 'practice-rooms',
        label: '연습실 배정',
        icon: <DoorOpen className="w-4 h-4" />,
        iconBgClass: 'bg-emerald-500',
        onClick: () => setActiveTab('practice-rooms'),
      },
      {
        id: 'today-lesson',
        label: '수업 노트 기록',
        icon: <Edit3 className="w-4 h-4" />,
        iconBgClass: 'bg-slate-900',
        onClick: () => setActiveTab('today-lesson'),
      },
      {
        id: 'attendance',
        label: '출결 체크',
        icon: <CheckSquare className="w-4 h-4" />,
        iconBgClass: 'bg-amber-500',
        onClick: () => setActiveTab('attendance'),
      },
    ],
    [setActiveTab]
  );

  return <FloatingActionMenu items={items} className={className} ariaLabel="빠른 수업 메뉴" />;
};
