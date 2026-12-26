import { useMemo, type FC } from 'react';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { useApp } from '@/context/AppContext';
import { useOptionalOrganization } from '@/core/organizations/OrganizationProvider';
import { useTenantConsultations } from '@/core/query/useTenantEntities';
import { ConsultationHubView, type UnifiedConsultationRow } from '@/capabilities/consultation_crm';
import { AvailabilitySettingsView } from '@/capabilities/scheduling/availability';
import { ConsultationRecordModal } from '@/capabilities/consultation';
import type { ConsultationType } from '@/capabilities/consultation/types';
import { mapConsultationToStudentDraft } from '@/capabilities/consultation/utils/consultationStudentMapper';
import { StudentFormModal } from '@/capabilities/roster';
import type { Student } from '@/capabilities/roster/types/customer';

/**
 * 피아노 업종 통합 상담 대장 뷰
 * - 공통 ConsultationHubView(consultation_crm Capability)에 AppContext·Storage·타 Capability 모달 어댑터 주입
 */
export const PianoConsultationHubView: FC = () => {
  const { showToast, setActiveTab } = useApp();
  const orgContext = useOptionalOrganization();
  const orgId = orgContext?.currentOrganization?.id;
  const { data: consultations } = useTenantConsultations(orgId);

  const deps = useMemo(
    () => ({
      showToast,
      setActiveTab,
      getConsultations: () => consultations,
    }),
    [showToast, setActiveTab, consultations]
  );

  return (
    <div className={DESKTOP_CONTAINERS.wide}>
      <ConsultationHubView
        deps={deps}
        renderAvailabilitySettings={(onClose) => (
          <AvailabilitySettingsView
            embedded
            title="상담 가능시간"
            defaultSlotTitle="상담"
            defaultSlotMinutes={30}
            onClose={onClose}
          />
        )}
        renderRecordModal={({ row, onClose, onSaved, onPromoteToCustomer }) => (
          <ConsultationRecordModal
            isOpen
            onClose={onClose}
            onSaved={onSaved}
            onPromoteToStudent={(draft) => onPromoteToCustomer(draft as unknown as Record<string, unknown>)}
            initialData={{
              id: row.consultationRecord?.id,
              studentId: row.registeredStudentId,
              studentName: row.studentName || row.applicantName,
              parentName: row.applicantName,
              phone: row.phone,
              date: row.consultationRecord?.date || row.scheduledAt?.slice(0, 10),
              type: row.consultationRecord?.type as ConsultationType | undefined,
              content: row.consultationRecord?.content || row.notes,
              result: row.consultationRecord?.result,
              nextDate: row.consultationRecord?.nextDate,
            }}
          />
        )}
        renderRegisterModal={({ row, onClose, onSaved }) => {
          const isDraft = 'specialNotes' in (row as object);
          const u = row as UnifiedConsultationRow;
          return (
            <StudentFormModal
              isOpen
              onClose={onClose}
              student={
                isDraft
                  ? (row as unknown as Student)
                  : (mapConsultationToStudentDraft({
                      consultationId: u.id,
                      studentName: u.studentName,
                      parentName: u.applicantName,
                      phone: u.phone,
                      coursePreference: u.coursePreference,
                      notes: u.rawNotes || u.notes,
                    }) as unknown as Student)
              }
              onSaved={onSaved}
            />
          );
        }}
      />
    </div>
  );
};
