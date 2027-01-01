import { useEffect, useState, type FC } from 'react';
import { Calendar, DoorOpen } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useStaffGrants } from '@/hooks/useStaffGrants';
import { useStaffScope } from '@/hooks/useStaffScope';
import { AcademyCalendarView } from '../calendar/AcademyCalendarView';
import { PageHeader, Modal } from '@/shared/components';
import { MakeupManagementView } from '../makeup/MakeupManagementView';
import { PracticeRoomBookingView } from '../practiceRooms/PracticeRoomBookingView';

type ScheduleSegment = 'calendar' | 'rooms';

/**
 * 피아노 일정 뷰
 * - 통합 캘린더(정규 레슨 + 보강 + 학원 일정·행사)와 연습실을 상단 탭으로 즉시 전환
 * - 보강은 시간표/캘린더 상단 액션(보강 일정 관리)으로 직관적 연계
 */
export const PianoScheduleView: FC = () => {
  const { activeTab, setActiveTab } = useApp();
  const { isScoped } = useStaffScope();
  const { allow } = useStaffGrants();
  const canRooms = !isScoped || allow('practiceRooms');

  const [showMakeupModal, setShowMakeupModal] = useState(false);

  // makeups 딥링크 진입 시 탭 상태를 덮어쓰지 않고 모달을 열며, 닫을 때 캘린더로 전환
  useEffect(() => {
    if (activeTab === 'makeups') {
      setShowMakeupModal(true);
    }
  }, [activeTab]);

  const handleCloseMakeupModal = () => {
    setShowMakeupModal(false);
    if (activeTab === 'makeups') {
      setActiveTab('calendar');
    }
  };

  useEffect(() => {
    if (!canRooms && activeTab === 'practice-rooms') {
      setActiveTab('calendar');
    }
  }, [canRooms, activeTab, setActiveTab]);

  const isRoomsView = activeTab === 'practice-rooms' && canRooms;

  const title = isRoomsView ? '연습실 예약' : '캘린더';
  const TitleIcon = isRoomsView ? DoorOpen : Calendar;

  return (
    <div className="max-w-7xl mx-auto w-full space-y-4 pb-4">
      <PageHeader
        icon={<TitleIcon className="w-5 h-5 text-slate-700" strokeWidth={1.5} />}
        title={title}
      />

      {!isRoomsView && <AcademyCalendarView embedded />}
      {isRoomsView && <PracticeRoomBookingView />}

      {/* 보강 레슨 추가 및 관리 모달 */}
      {showMakeupModal && (
        <Modal
          isOpen={showMakeupModal}
          onClose={handleCloseMakeupModal}
          title="보강 레슨 일정 추가 및 관리"
          maxWidth="4xl"
        >
          <div className="p-1">
            <MakeupManagementView embedded />
          </div>
        </Modal>
      )}
    </div>
  );
};
