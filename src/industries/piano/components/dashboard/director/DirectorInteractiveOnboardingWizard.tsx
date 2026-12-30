import { useEscapeKey } from '@/shared/hooks/useMoaHotkeys';

import React, { Suspense, lazy, useEffect, useState } from 'react';
import { OnboardingWizardShell } from '@/shared/components/onboarding';
import { formatCurrency } from '@/utils/formatters';
import {
  type OnboardingOperatingHours,
  type OnboardingStudentDraft,
  type OnboardingTimetablePlacement,
  DEFAULT_OPERATING_HOURS,
  DEFAULT_STUDENT_DRAFT,
  DEFAULT_PLACEMENT_DRAFT,
  validateOperatingHours,
  validateStudentDraft,
  validatePlacementDraft,
  generateAvailableLessonTimeSlots,
  generateHalfHourTimeOptions,
  getOnboardingStorageKey,
} from './directorOnboardingHelpers';
import { ArrowRight } from 'lucide-react';
import {
  WizardStep1Hours,
  WizardStep2Rooms,
  WizardStep3Textbooks,
  WizardStep4Student,
  WizardStep5Timetable,
  WizardStep6Complete,
} from './onboarding';
import { rosterStorage } from '@/capabilities/roster/infrastructure/rosterStorage';
import { StorageService } from '@/services/storage';
import { createRoom, getConfiguredRooms } from '@/core/organizations/utils/academyRooms';
import { roomSyncService } from '@/core/organizations/roomSyncService';
import { isSupabaseConfigured } from '@/lib/supabase';
import * as orgService from '@/core/organizations/services/organizationService';
import type { AcademyRoom } from '@/core/organizations/settingsTypes';
import { todayIsoLocal, dayOfMonthFromIso } from '@/shared/utils/localDate';
import { Button } from '@/shared/components/ui';
import { showToast } from '@/shared/feedback/uiFeedback';
const StudentBulkImportModal = lazy(() =>
  import('@/capabilities/roster/components/StudentBulkImportModal').then((m) => ({
    default: m.StudentBulkImportModal,
  }))
);
const BulkScheduleAssignModal = lazy(() =>
  import('@/capabilities/roster/components/schedule/BulkScheduleAssignModal').then((m) => ({
    default: m.BulkScheduleAssignModal,
  }))
);
import { StudentService } from '@/core/students';
import type { DayOfWeek } from '@/core/staff/workWindow';

export interface DirectorInteractiveOnboardingWizardProps {
  isOpen: boolean;
  onClose: () => void;
  organizationId?: string;
  onCompleted?: () => void;
}

export const DirectorInteractiveOnboardingWizard: React.FC<DirectorInteractiveOnboardingWizardProps> = ({
  isOpen,
  onClose,
  organizationId,
  onCompleted,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);

  // 1단계 상태: 운영 시간 & 레슨 규격
  const [hours, setHours] = useState<OnboardingOperatingHours>(DEFAULT_OPERATING_HOURS);

  // 2단계 상태: 강의실 설정
  const [rooms, setRooms] = useState<AcademyRoom[]>(() => {
    const existing = getConfiguredRooms(StorageService.getSettings());
    return existing.length > 0
      ? existing
      : [createRoom({ name: '피아노 1실' }), createRoom({ name: '피아노 2실' })];
  });

  // 3단계 상태: 교재 등록
  const [textbooks, setTextbooks] = useState(() => StorageService.getTextbooks());
  const [tbTitle, setTbTitle] = useState('');
  const [tbPrice, setTbPrice] = useState(12000);
  const [tbStock, setTbStock] = useState(5);
  const [isSavingTextbook, setIsSavingTextbook] = useState(false);

  // 4단계 상태: 첫 원생 정보
  const [student, setStudent] = useState<OnboardingStudentDraft>(DEFAULT_STUDENT_DRAFT);
  const [savedStudentId, setSavedStudentId] = useState<string | null>(null);
  const [isSavingRooms, setIsSavingRooms] = useState(false);
  const [isSavingStudent, setIsSavingStudent] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [isBulkScheduleModalOpen, setIsBulkScheduleModalOpen] = useState(false);
  const [importedStudents, setImportedStudents] = useState<Array<{ id: string; name: string }>>([]);

  // 5단계 상태: 시간표 배치 (다중 요일 + 요일별 30분 단위 시간 + 강의실)
  const [placement, setPlacement] = useState<OnboardingTimetablePlacement>(DEFAULT_PLACEMENT_DRAFT);

  useEffect(() => {
    if (!isOpen) return;
    const loaded = StorageService.getTextbooks();
    setTextbooks(loaded);
    const existingRooms = getConfiguredRooms(StorageService.getSettings());
    if (existingRooms.length > 0) {
      setRooms(existingRooms);
    }
    setStudent((prev) => {
      if (prev.courseSubject && loaded.some((t) => t.title === prev.courseSubject)) {
        return prev;
      }
      return { ...prev, courseSubject: loaded[0]?.title || '' };
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const startTimeOptions = generateHalfHourTimeOptions(8, 18);
  const endTimeOptions = generateHalfHourTimeOptions(12, 22);
  const timeSlots = generateAvailableLessonTimeSlots(hours.startTime, hours.endTime, 30);

  // 1단계 -> 2단계(강의실 설정) 이동
  const handleStep1Next = () => {
    const val = validateOperatingHours(hours);
    if (!val.isValid) {
      showToast(val.message || '운영 시간을 확인해 주세요.', 'warning');
      return;
    }
    setStep(2);
  };

  // 2단계 강의실 개수 변경
  const handleRoomCountChange = (count: number) => {
    const safeCount = Math.max(1, Math.min(12, count));
    setRooms((prev) => {
      if (safeCount === prev.length) return prev;
      if (safeCount < prev.length) return prev.slice(0, safeCount);
      const next = [...prev];
      while (next.length < safeCount) {
        next.push(createRoom({ name: `피아노 ${next.length + 1}실` }));
      }
      return next;
    });
  };

  // 2단계 -> 3단계(교재 등록) 이동
  const handleStep2RoomsNext = async () => {
    if (isSavingRooms) return;
    const cleaned = rooms
      .map((r, idx) => ({
        ...r,
        name: r.name.trim() || `피아노 ${idx + 1}실`,
      }))
      .filter((r) => r.name.length > 0);
    if (cleaned.length === 0) {
      showToast('최소 1개 이상의 강의실을 입력해 주세요.', 'warning');
      return;
    }
    setIsSavingRooms(true);
    try {
      const currentSettings = StorageService.getSettings();
      StorageService.saveSettings({
        ...currentSettings,
        rooms: cleaned,
      });
      await roomSyncService.syncRooms(organizationId, cleaned);
      setRooms(cleaned);
      setTextbooks(StorageService.getTextbooks());
      setStep(3);
    } catch {
      showToast('강의실 설정 서버 동기화에 실패했습니다. 네트워크 연결 확인 후 다시 시도해 주세요.', 'error');
    } finally {
      setIsSavingRooms(false);
    }
  };

  // 3단계 교재 추가
  const handleAddTextbook = async () => {
    const cleanTitle = tbTitle.trim();
    if (!cleanTitle) {
      showToast('교재명을 입력해 주세요.', 'warning');
      return;
    }
    if (isSavingTextbook) return;
    setIsSavingTextbook(true);
    try {
      const saved = await StorageService.saveTextbook({
        title: cleanTitle,
        salePrice: tbPrice,
        price: tbPrice,
        stock: Math.max(0, tbStock),
        isForSale: true,
      });
      const refreshed = StorageService.getTextbooks();
      setTextbooks(refreshed);
      setStudent((prev) => ({
        ...prev,
        courseSubject: prev.courseSubject || saved.title,
      }));
      setTbTitle('');
      showToast(`'${saved.title}' 교재가 등록되었습니다.`, 'success');
    } catch {
      showToast('교재 등록 중 오류가 발생했습니다.', 'error');
    } finally {
      setIsSavingTextbook(false);
    }
  };

  // 3단계 -> 4단계(첫 원생 등록) 이동
  const handleStep3TextbookNext = () => {
    const refreshed = StorageService.getTextbooks();
    setTextbooks(refreshed);
    setStudent((prev) => {
      if (prev.courseSubject && refreshed.some((t) => t.title === prev.courseSubject)) {
        return prev;
      }
      return { ...prev, courseSubject: refreshed[0]?.title || '' };
    });
    setStep(4);
  };

  // 4단계 -> 5단계(시간표 배치) 이동 (원생 실제 저장)
  const handleStep4StudentNext = () => {
    const val = validateStudentDraft(student);
    if (!val.isValid) {
      showToast(val.message || '원생 정보를 확인해 주세요.', 'warning');
      return;
    }
    if (isSavingStudent) return;
    setIsSavingStudent(true);

    try {
      const activeTeacher = rosterStorage.getTeachers().find((t) => t.status === 'active');
      const existingStudent = savedStudentId
        ? rosterStorage.getStudentById(savedStudentId)
        : undefined;
      const saved = rosterStorage.saveStudent({
        ...(existingStudent ?? {}),
        ...(savedStudentId ? { id: savedStudentId } : {}),
        studentNumber: existingStudent?.studentNumber ?? '',
        name: student.name.trim(),
        gender: existingStudent?.gender ?? 'M',
        birthDate: student.birthDate.trim() || existingStudent?.birthDate || '',
        school: existingStudent?.school ?? '',
        grade: existingStudent?.grade ?? '',
        parentName: student.parentName || `${student.name} 학부모`,
        parentPhone: student.parentPhone.trim(),
        phone: existingStudent?.phone,
        joinDate: existingStudent?.joinDate ?? todayIsoLocal(),
        status: existingStudent?.status ?? 'active',
        teacherId: existingStudent?.teacherId ?? activeTeacher?.id ?? 't-director',
        teacherName: existingStudent?.teacherName ?? activeTeacher?.name ?? '원장님',
        classIds: existingStudent?.classIds ?? [],
        level: student.courseSubject || existingStudent?.level || '입문',
        tuitionFee: student.tuitionFee || 180000,
        paymentDay: student.paymentDay || existingStudent?.paymentDay || dayOfMonthFromIso(todayIsoLocal()),
      });

      setSavedStudentId(saved.id);
      setPlacement((prev) => {
        const defaultTime = timeSlots.includes(prev.startTime)
          ? prev.startTime
          : timeSlots[0] || '14:00';
        const validDays = (prev.daysOfWeek || [prev.dayOfWeek]).filter((d) =>
          hours.operatingDays.includes(d)
        );
        const nextDays = validDays.length > 0 ? validDays : [hours.operatingDays[0] || '월'];
        const nextDayTimes: Record<string, string> = {};
        for (const d of nextDays) {
          const existingT = prev.dayTimes?.[d];
          nextDayTimes[d] = existingT && timeSlots.includes(existingT) ? existingT : defaultTime;
        }
        return {
          ...prev,
          dayOfWeek: nextDays[0],
          startTime: nextDayTimes[nextDays[0]] || defaultTime,
          daysOfWeek: nextDays,
          dayTimes: nextDayTimes,
          room: prev.room && rooms.some((r) => r.name === prev.room) ? prev.room : rooms[0]?.name || '피아노 1실',
        };
      });
      showToast(`'${saved.name}' 원생이 등록되었습니다!`, 'success');
      setStep(5);
    } catch {
      showToast('원생 등록 중 오류가 발생했습니다. 다시 시도해 주세요.', 'error');
    } finally {
      setIsSavingStudent(false);
    }
  };

  // 5단계 -> 6단계 이동 (다중 요일·시간별 Class 생성 & 배정)
  const handleStep5PlacementNext = () => {
    const val = validatePlacementDraft(placement);
    if (!val.isValid) {
      showToast(val.message || '시간표 배치를 확인해 주세요.', 'warning');
      return;
    }

    try {
      const activeTeacher = rosterStorage.getTeachers().find((t) => t.status === 'active');
      const targetRoom = placement.room || rooms[0]?.name || '피아노 1실';
      const selectedDays =
        placement.daysOfWeek && placement.daysOfWeek.length > 0
          ? placement.daysOfWeek
          : [placement.dayOfWeek];

      // 동일 시작 시간끼리 묶어 ClassItem 생성
      const daysByTime = new Map<string, DayOfWeek[]>();
      for (const day of selectedDays) {
        const t = placement.dayTimes?.[day] || placement.startTime;
        const list = daysByTime.get(t) || [];
        list.push(day as DayOfWeek);
        daysByTime.set(t, list);
      }

      const createdClassIds: string[] = [];
      for (const [startTime, groupDays] of daysByTime.entries()) {
        const [startH, startM] = startTime.split(':').map(Number);
        const endTotalMin = (startH || 14) * 60 + (startM || 0) + (hours.lessonDurationMinutes || 50);
        const endH = Math.floor(endTotalMin / 60);
        const endM = endTotalMin % 60;
        const endTime = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

        const createdClass = StorageService.saveClass({
          name: `${groupDays.join('·')} ${startTime} ${student.courseSubject || '레슨'}`,
          teacherId: activeTeacher?.id ?? 't-director',
          teacherName: placement.teacherName || activeTeacher?.name || '원장님',
          daysOfWeek: groupDays,
          startTime,
          endTime,
          capacity: 4,
          room: targetRoom,
          level: student.courseSubject || '입문',
        });
        if (createdClass?.id) {
          createdClassIds.push(createdClass.id);
        }
      }

      if (savedStudentId && createdClassIds.length > 0) {
        const existingStudent = rosterStorage.getStudentById(savedStudentId);
        if (existingStudent) {
          rosterStorage.saveStudent({
            ...existingStudent,
            classIds: Array.from(new Set([...(existingStudent.classIds || []), ...createdClassIds])),
          });
        }
      }

      showToast('🎹 시간표 수업 배치가 완료되었습니다!', 'success');
      setStep(6);
    } catch {
      showToast('시간표 배치 중 오류가 발생했습니다. 다시 시도해 주세요.', 'error');
    }
  };

  // 최종 완료 및 닫기 (조직 설정 + 로컬 캐시 동시 동기화)
  const handleFinish = async () => {
    if (isFinishing) return;
    setIsFinishing(true);
    try {
      const currentSettings = StorageService.getSettings();
      if (currentSettings) {
        StorageService.saveSettings({
          ...currentSettings,
          onboarding_status: 'completed',
        } as typeof currentSettings & { onboarding_status: string });
      }
      if (isSupabaseConfigured() && organizationId) {
        await orgService.updateOrganization(organizationId, {
          settings: {
            ...(currentSettings || {}),
            onboarding_status: 'completed',
          } as Partial<NonNullable<typeof currentSettings> & { onboarding_status: string }>,
        });
      } else if (!isSupabaseConfigured() && typeof window !== 'undefined' && window.localStorage) {
        const key = getOnboardingStorageKey(organizationId);
        window.localStorage.setItem(key, JSON.stringify({ completed: true, completedAt: new Date().toISOString() }));
      }
      onCompleted?.();
      onClose();
    } catch {
      showToast('학원 설정 완료 상태 저장에 실패했습니다. 다시 시도해 주세요.', 'error');
    } finally {
      setIsFinishing(false);
    }
  };

  return (
    <>
      <OnboardingWizardShell
        isOpen={isOpen}
        onClose={onClose}
        title="3분 만에 끝내는 피아노 학원 기본 세팅"
        subtitle="운영 시간, 강의실, 교재, 첫 원생, 시간표 배치까지 간편하게 완성합니다."
        iconEmoji="🎹"
        steps={[
          { num: 1, label: '운영시간' },
          { num: 2, label: '강의실' },
          { num: 3, label: '교재 등록' },
          { num: 4, label: '첫 원생' },
          { num: 5, label: '시간표 배치' },
          { num: 6, label: '완료' },
        ]}
        currentStep={step}
        onPrev={step > 1 && step < 6 ? () => setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4 | 5) : undefined}
        dismissLabel={step === 6 ? undefined : '나중에 설정하기'}
        footerAction={
          <>
            {step === 1 && (
              <Button
                type="button"
                variant="primary"
                onClick={handleStep1Next}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                다음: 강의실 설정하기
              </Button>
            )}

            {step === 2 && (
              <Button
                type="button"
                variant="primary"
                disabled={isSavingRooms}
                isLoading={isSavingRooms}
                onClick={() => void handleStep2RoomsNext()}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {isSavingRooms ? '저장 중...' : '다음: 교재 등록하기'}
              </Button>
            )}

            {step === 3 && (
              <Button
                type="button"
                variant="primary"
                onClick={handleStep3TextbookNext}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {textbooks.length > 0 ? '다음: 첫 원생 등록하기' : '건너뛰고 첫 원생 등록하기'}
              </Button>
            )}

            {step === 4 && (
              <Button
                type="button"
                variant="primary"
                disabled={isSavingStudent}
                onClick={handleStep4StudentNext}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {isSavingStudent ? '저장 중...' : '다음: 시간표에 배치하기'}
              </Button>
            )}

            {step === 5 && (
              <Button
                type="button"
                variant="primary"
                onClick={handleStep5PlacementNext}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                시간표에 배정 완료
              </Button>
            )}

            {step === 6 && (
              <Button
                type="button"
                variant="primary"
                disabled={isFinishing}
                isLoading={isFinishing}
                onClick={() => void handleFinish()}
              >
                {isFinishing ? '저장 중...' : '우리 학원 대시보드 시작하기'}
              </Button>
            )}
          </>
        }
      >
          {step === 1 && (
            <WizardStep1Hours
              hours={hours}
              setHours={setHours}
              startTimeOptions={startTimeOptions}
              endTimeOptions={endTimeOptions}
            />
          )}

          {step === 2 && (
            <WizardStep2Rooms
              rooms={rooms}
              setRooms={setRooms}
              onRoomCountChange={handleRoomCountChange}
            />
          )}

          {step === 3 && (
            <WizardStep3Textbooks
              textbooks={textbooks}
              tbTitle={tbTitle}
              setTbTitle={setTbTitle}
              tbPrice={tbPrice}
              setTbPrice={setTbPrice}
              tbStock={tbStock}
              setTbStock={setTbStock}
              isSavingTextbook={isSavingTextbook}
              onAddTextbook={handleAddTextbook}
            />
          )}

          {step === 4 && (
            <WizardStep4Student
              student={student}
              setStudent={setStudent}
              textbooks={textbooks}
              onOpenBulkImport={() => setIsBulkImportOpen(true)}
            />
          )}

          {step === 5 && (
            <WizardStep5Timetable
              hours={hours}
              rooms={rooms}
              student={student}
              placement={placement}
              setPlacement={setPlacement}
              timeSlots={timeSlots}
            />
          )}

          {step === 6 && (
            <WizardStep6Complete
              hours={hours}
              rooms={rooms}
              textbooks={textbooks}
              student={student}
              placement={placement}
              onOpenBulkImport={() => setIsBulkImportOpen(true)}
            />
          )}

        {/* 하단 네비게이션 액션 버튼 */}
      </OnboardingWizardShell>

      {/* 엑셀 복사/붙여넣기 대량 등록 모달 연동 */}
      {isBulkImportOpen && (
        <Suspense fallback={null}>
          <StudentBulkImportModal
            isOpen={true}
            onClose={() => setIsBulkImportOpen(false)}
            onCompleted={() => {
              setIsBulkImportOpen(false);
              const allSt = StudentService.getStudents();
              setImportedStudents(allSt.map((s) => ({ id: s.id, name: s.name })));
              setIsBulkScheduleModalOpen(true);
            }}
          />
        </Suspense>
      )}

      {/* 대량 등록된 원생 시간표 일괄 배정 모달 연동 (구멍 1 -> 2번 자연 연계) */}
      {isBulkScheduleModalOpen && (
        <Suspense fallback={null}>
          <BulkScheduleAssignModal
            isOpen={true}
            onClose={() => setIsBulkScheduleModalOpen(false)}
            selectedStudents={importedStudents}
            onAssigned={(msg) => {
              showToast(msg, 'success');
              setIsBulkScheduleModalOpen(false);
            }}
          />
        </Suspense>
      )}
    </>
  );
};
