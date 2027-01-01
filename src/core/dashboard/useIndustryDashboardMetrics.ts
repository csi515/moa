import { useMemo } from 'react';
import { useStaffScope } from '@/hooks/useStaffScope';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { useOptionalOrganization } from '@/core/organizations/OrganizationProvider';
import {
  useTenantCheckedInCount,
  useTenantClasses,
  useTenantCustomers,
  useTenantStaff,
} from '@/core/query/useTenantEntities';
import type { ClassItem } from '@/types/classItem';
import type { Student } from '@/types/customer';
import type { Teacher } from '@/types/teacher';

export interface IndustryDashboardMetrics {
  today: string;
  students: Student[];
  checkedInToday: number;
  teachers: Teacher[];
  classes: ClassItem[];
  isLoading: boolean;
}

/**
 * 업종 공통 대시보드 지표 (원생·출입·강사·반)
 * 공통 useTenantEntities 훅을 통해 DB 단일 원천(SSOT)을 재사용합니다.
 */
export function useIndustryDashboardMetrics(): IndustryDashboardMetrics {
  const { scopeStudents } = useStaffScope();
  const orgContext = useOptionalOrganization();
  const orgId = orgContext?.currentOrganization?.id;
  const today = todayIsoLocal();

  const customersQuery = useTenantCustomers(orgId);
  const staffQuery = useTenantStaff(orgId);
  const classesQuery = useTenantClasses(orgId);
  const checkedInQuery = useTenantCheckedInCount(orgId, today);

  const students = useMemo(
    () =>
      scopeStudents(customersQuery.data).filter((student) => student.status === 'active'),
    [customersQuery.data, scopeStudents]
  );

  const teachers = useMemo(
    () => staffQuery.data.filter((teacher) => teacher.status === 'active'),
    [staffQuery.data]
  );

  return {
    today,
    students,
    checkedInToday: checkedInQuery.data,
    teachers,
    classes: classesQuery.data,
    isLoading:
      customersQuery.isLoading ||
      staffQuery.isLoading ||
      classesQuery.isLoading ||
      checkedInQuery.isLoading,
  };
}
