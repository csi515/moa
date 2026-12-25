import React from 'react';
import type { Student } from '@/types/customer';
import { useModuleLabels } from '@/core/labels';
import { getCustomerLabel } from '@/core/industry/industryUi';
import { usePermissions } from '@/core/auth/usePermissions';
import { UniversalActivityTimelineView } from '@/core/activities/components/UniversalActivityTimelineView';

interface StudentDetailMemoTabProps {
  student: Student;
}

/** 활동 탭 — UniversalActivityTimeline 연동 */
export const StudentDetailMemoTab: React.FC<StudentDetailMemoTabProps> = ({ student }) => {
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const customerLabel = labels.customer.singular || getCustomerLabel(industry);

  return (
    <UniversalActivityTimelineView
      targetType="student"
      targetId={student.id}
      title={`${customerLabel} 업무 메모 & 이력`}
    />
  );
};
