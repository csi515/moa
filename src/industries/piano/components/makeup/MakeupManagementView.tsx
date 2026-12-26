import React, { useMemo } from 'react';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { useApp } from '@/context/AppContext';
import { StorageService } from '@/services/storage';
import { useOptionalOrganization } from '@/core/organizations/OrganizationProvider';
import {
  useTenantClasses,
  useTenantCustomers,
  useTenantStaff,
} from '@/core/query/useTenantEntities';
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
 * - 공통 MakeupScheduleManagementView(makeup_lesson_pass Capability)에 useTenantEntities·충돌·알림 어댑터 주입
 */
export const MakeupManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { showToast } = useApp();
  const orgContext = useOptionalOrganization();
  const orgId = orgContext?.currentOrganization?.id;

  const { data: customers } = useTenantCustomers(orgId);
  const { data: teachers } = useTenantStaff(orgId);
  const { data: classes } = useTenantClasses(orgId);

  const deps = useMemo<MakeupScheduleManagementDeps>(
    () => ({
      showToast,
      getCustomers: () => customers,
      getTeachers: () => teachers,
      getClasses: () => classes,
      getSettings: () => StorageService.getSettings(),
      getMakeupItems: () => StorageService.getMakeupItems(),
      completeMakeup: (attendanceId) => StorageService.completeMakeup(attendanceId),
      checkSlotConflicts: ({ classes: clsList, makeups, candidate }) => {
        const conflicts = findMakeupSlotConflicts({
          classes: clsList as Parameters<typeof findMakeupSlotConflicts>[0]['classes'],
          makeups: makeups as unknown as MakeupItem[],
          candidate,
        });
        return conflicts.length > 0 ? formatConflictSummary(conflicts) : null;
      },
      notifyScheduled: (item) => {
        notifyParentMakeupScheduled(item as unknown as MakeupItem);
      },
    }),
    [showToast, customers, teachers, classes]
  );

  return (
    <div className={DESKTOP_CONTAINERS.wide}>
      <MakeupScheduleManagementView deps={deps} embedded={embedded} />
    </div>
  );
};
