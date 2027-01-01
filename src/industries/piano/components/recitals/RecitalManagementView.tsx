import React, { useMemo } from 'react';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { useApp } from '@/context/AppContext';
import { RecitalService } from '@/industries/piano/services/recitalService';
import { ACADEMY_EVENT_TYPE_LABEL } from '@/industries/piano/config/eventLabels';
import { EventManagementView, type EventManagementDeps } from '@/capabilities/event_contest_hub';

/**
 * 피아노 연주회·콩쿠르 관리 뷰
 * - 공통 EventManagementView(event_contest_hub Capability)에 RecitalService·라벨·AppContext 주입
 */
export const RecitalManagementView: React.FC = () => {
  const { showToast, openConfirmDialog } = useApp();

  const deps = useMemo<EventManagementDeps>(
    () => ({
      showToast,
      openConfirmDialog,
      eventTypeLabels: ACADEMY_EVENT_TYPE_LABEL,
      getActiveCustomers: () => RecitalService.getActiveStudents(),
      getEvents: () => RecitalService.getRecitalEvents(),
      getEventById: (id) => RecitalService.getEventById(id),
      getParticipantSummaries: (id) => RecitalService.getParticipantSummaries(id),
      getVideosByEventId: (id) => RecitalService.getVideosByEventId(id),
      saveEvent: (event) => RecitalService.saveEvent(event),
      deleteEvent: (id) => RecitalService.deleteEvent(id),
      addParticipant: (eventId, studentId) => RecitalService.addParticipant(eventId, studentId),
      removeParticipant: (eventId, studentId) => RecitalService.removeParticipant(eventId, studentId),
      getRepertoireOptions: () => RecitalService.getRepertoireOptions(),
      getExportedAchievementKeys: (eventId) => RecitalService.getExportedAchievementKeys(eventId),
      exportAchievements: (items) => RecitalService.exportAchievements(items),
      getLedgerPaidStudentIds: (eventId) => RecitalService.getLedgerPaidStudentIds(eventId),
    }),
    [showToast, openConfirmDialog]
  );

  return (
    <div className={DESKTOP_CONTAINERS.wide}>
      <EventManagementView
        deps={deps}
        title="연주회·콩쿠르 관리"
        description="정기 연주회 참가 원생 배정, 연주곡 선곡 및 콩쿠르 출전 이력 관리"
      />
    </div>
  );
};
