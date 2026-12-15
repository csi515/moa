import React, { useMemo } from 'react';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { useApp } from '@/context/AppContext';
import { StorageService } from '@/services/storage';
import {
  findMakeupSlotConflicts,
  formatConflictSummary,
  notifyParentMakeupScheduled,
} from '@/capabilities/scheduling';
import type { MakeupItem } from '@/capabilities/attendance/domain/types';
import {
  MakeupScheduleManagementView,
  type MakeupScheduleManagementDeps,
} from '@/capabilities/makeup_lesson_pass';

/**
 * 피아노 보강 관리 뷰
 * - 공통 MakeupScheduleManagementView(makeup_lesson_pass Capability)에 StorageService·충돌·알림 어댑터 주입
 */
export const MakeupManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { showToast } = useApp();

  const deps = useMemo<MakeupScheduleManagementDeps>(
    () => ({
      showToast,
      getCustomers: () => StorageService.getStudents(),
      getTeachers: () => StorageService.getTeachers(),
      getClasses: () => StorageService.getClasses(),
      getSettings: () => StorageService.getSettings(),
      getMakeupItems: () => StorageService.getMakeupItems(),
      completeMakeup: (attendanceId) => StorageService.completeMakeup(attendanceId),
      checkSlotConflicts: ({ classes, makeups, candidate }) => {
        const conflicts = findMakeupSlotConflicts({
          classes: classes as Parameters<typeof findMakeupSlotConflicts>[0]['classes'],
          makeups: makeups as unknown as MakeupItem[],
          candidate,
        });
        return conflicts.length > 0 ? formatConflictSummary(conflicts) : null;
      },
      notifyScheduled: (item) => {
        notifyParentMakeupScheduled(item as unknown as MakeupItem);
      },
    }),
    [showToast]
  );

  return (
    <div className={DESKTOP_CONTAINERS.wide}>
      <MakeupScheduleManagementView deps={deps} embedded={embedded} />
    </div>
  );
};
