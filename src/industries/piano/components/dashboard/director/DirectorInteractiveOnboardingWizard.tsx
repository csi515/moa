import { useEscapeKey } from '@/shared/hooks/useMoaHotkeys';

import React, { useEffect, useState } from 'react';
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
import { Clock, UserPlus, Calendar, CheckCircle2, Sparkles, ArrowRight, ArrowLeft, X, FileSpreadsheet, BookOpen, Plus, DoorOpen, Trash2 } from 'lucide-react';
import { rosterStorage } from '@/capabilities/roster/infrastructure/rosterStorage';
import { StorageService } from '@/services/storage';
import { createRoom, getConfiguredRooms } from '@/core/organizations/utils/academyRooms';
import type { AcademyRoom } from '@/core/organizations/settingsTypes';
import { todayIsoLocal, formatBirthDateWithAge, formatAgeBadge, dayOfMonthFromIso } from '@/shared/utils/localDate';
import { BirthDateInput, Button, Input } from '@/shared/components/ui';
import { formatPhoneNumber } from '@/shared/components/ui/SmartInput';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { showToast } from '@/shared/feedback/uiFeedback';
import { StudentBulkImportModal } from '@/capabilities/roster/components/StudentBulkImportModal';
import { BulkScheduleAssignModal } from '@/capabilities/roster/components/schedule/BulkScheduleAssignModal';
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
  const [isSavingStudent, setIsSavingStudent] = useState(false);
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
  const handleStep2RoomsNext = () => {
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
    try {
      const currentSettings = StorageService.getSettings();
      StorageService.saveSettings({
        ...currentSettings,
        rooms: cleaned,
      });
      setRooms(cleaned);
      setTextbooks(StorageService.getTextbooks());
      setStep(3);
    } catch {
      showToast('강의실 설정 저장 중 오류가 발생했습니다.', 'error');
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

  // 최종 완료 및 닫기
  const handleFinish = () => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const key = getOnboardingStorageKey(organizationId);
        window.localStorage.setItem(key, JSON.stringify({ completed: true, completedAt: new Date().toISOString() }));
      }
    } catch {
      // ignore
    }
    onCompleted?.();
    onClose();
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
                onClick={handleStep2RoomsNext}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                다음: 교재 등록하기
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
                onClick={handleFinish}
              >
                우리 학원 대시보드 시작하기
              </Button>
            )}
          </>
        }
      >
          {/* STEP 1: 운영시간 & 레슨 규격 */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px 0' }}>
                  1단계: 학원 레슨 운영 시간을 알려주세요
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                  선택하신 요일과 시간대를 바탕으로 최적의 수업 시간표 틀을 자동 구성합니다.
                </p>
              </div>

              {/* 요일 선택 칩 */}
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  레슨 운영 요일
                </label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {['월', '화', '수', '목', '금', '토', '일'].map((day) => {
                    const isSelected = hours.operatingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => {
                          setHours((prev) => ({
                            ...prev,
                            operatingDays: isSelected
                              ? prev.operatingDays.filter((d) => d !== day)
                              : [...prev.operatingDays, day],
                          }));
                        }}
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '10px',
                          border: isSelected ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                          background: isSelected ? '#e0e7ff' : '#ffffff',
                          color: isSelected ? '#3730a3' : '#475569',
                          fontWeight: 700,
                          fontSize: '14px',
                          cursor: 'pointer',
                        }}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 시간대 선택 */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    첫 수업 시작 시간
                  </label>
                  <select
                    value={hours.startTime}
                    onChange={(e) => setHours((prev) => ({ ...prev, startTime: e.target.value }))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                  >
                    {startTimeOptions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    마지막 수업 종료 시간
                  </label>
                  <select
                    value={hours.endTime}
                    onChange={(e) => setHours((prev) => ({ ...prev, endTime: e.target.value }))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                  >
                    {endTimeOptions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 1회 레슨 시간 */}
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  1회 레슨 시간 (수업 + 피아노 연습)
                </label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {[30, 40, 50, 60].map((mins) => {
                    const isSelected = hours.lessonDurationMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setHours((prev) => ({ ...prev, lessonDurationMinutes: mins }))}
                        style={{
                          flex: 1,
                          padding: '10px',
                          borderRadius: '8px',
                          border: isSelected ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                          background: isSelected ? '#eef2ff' : '#ffffff',
                          color: isSelected ? '#4338ca' : '#64748b',
                          fontWeight: 700,
                          fontSize: '13px',
                          cursor: 'pointer',
                        }}
                      >
                        {mins}분 수업
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: 강의실 설정 */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <DoorOpen className="w-4 h-4 text-slate-700" />
                  2단계: 강의실 개수와 이름을 입력해 주세요
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  시간표 배치 시 사용할 강의실 목록입니다. 나중에 학원 설정에서도 수정할 수 있습니다.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <span className="text-xs font-bold text-slate-700">강의실 개수</span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={rooms.length <= 1}
                    onClick={() => handleRoomCountChange(rooms.length - 1)}
                  >
                    -
                  </Button>
                  <span className="w-10 text-center text-sm font-bold text-slate-900 tabular-nums">
                    {rooms.length}개
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={rooms.length >= 12}
                    onClick={() => handleRoomCountChange(rooms.length + 1)}
                  >
                    +
                  </Button>
                </div>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {rooms.map((room, idx) => (
                  <div key={room.id} className="flex items-center gap-2">
                    <span className="w-14 text-xs font-semibold text-slate-500 shrink-0">
                      강의실 {idx + 1}
                    </span>
                    <Input
                      type="text"
                      inputSize="sm"
                      placeholder={`예: 피아노 ${idx + 1}실`}
                      value={room.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRooms((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                        );
                      }}
                    />
                    {rooms.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setRooms((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`강의실 ${idx + 1} 삭제`}
                        className="text-slate-400 hover:text-rose-600 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: 교재 등록 */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  3단계: 학원에서 사용하는 교재를 먼저 등록해 보세요
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  여기서 등록한 교재만 원생 등록 및 수납 시 선택할 수 있습니다. (나중에 교재 관리에서도 추가할 수 있습니다.)
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      교재명 *
                    </label>
                    <Input
                      type="text"
                      inputSize="sm"
                      placeholder="예: 바이엘 상권"
                      value={tbTitle}
                      onChange={(e) => setTbTitle(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      판매가
                    </label>
                    <CurrencyInput
                      inputSize="sm"
                      value={tbPrice}
                      onChange={(val) => setTbPrice(val)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      초기 재고 (권)
                    </label>
                    <Input
                      type="number"
                      inputSize="sm"
                      min={0}
                      value={tbStock}
                      onChange={(e) => setTbStock(Math.max(0, Number(e.target.value) || 0))}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isSavingTextbook || !tbTitle.trim()}
                    onClick={() => void handleAddTextbook()}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                  >
                    {isSavingTextbook ? '등록 중...' : '교재 추가'}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                    등록된 교재 ({textbooks.length}권)
                  </span>
                </div>
                {textbooks.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-xl">
                    아직 등록된 교재가 없습니다. 위에서 교재를 추가하거나 건너뛰고 진행할 수 있습니다.
                  </p>
                ) : (
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                    {textbooks.map((tb) => (
                      <div key={tb.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-semibold text-slate-800">{tb.title}</span>
                        <span className="text-slate-500 tabular-nums">
                          {formatCurrency(tb.salePrice ?? tb.price ?? 0)} · 재고 {tb.stock ?? 0}권
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: 첫 원생 등록 */}
          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px 0' }}>
                    4단계: 우리 학원의 첫 원생을 등록해 주세요
                  </h3>
                  <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                    원생 이름과 학부모 연락처만 입력하면 3초 만에 기본 등록이 완료됩니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBulkImportOpen(true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #c7d2fe',
                    background: '#eef2ff',
                    color: '#4338ca',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <FileSpreadsheet className="w-4 h-4 text-slate-800" />
                  <span>기존 엑셀 복사 붙여넣기(Ctrl+V)</span>
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    원생 이름 *
                  </label>
                  <input
                    type="text"
                    placeholder="예: 김민준"
                    value={student.name}
                    onChange={(e) => setStudent((prev) => ({ ...prev, name: e.target.value }))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <label style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
                      생년월일
                    </label>
                    {formatAgeBadge(student.birthDate) && (
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#1d4ed8', background: '#eff6ff', padding: '2px 8px', borderRadius: '9999px' }}>
                        {formatAgeBadge(student.birthDate)}
                      </span>
                    )}
                  </div>
                  <BirthDateInput
                    value={student.birthDate}
                    onChange={(birthDate) => setStudent((prev) => ({ ...prev, birthDate }))}
                    showHint={false}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    학부모 연락처 *
                  </label>
                  <input
                    type="text"
                    placeholder="010-0000-0000"
                    value={student.parentPhone}
                    onChange={(e) => setStudent((prev) => ({ ...prev, parentPhone: formatPhoneNumber(e.target.value) }))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    학부모 성함 (선택)
                  </label>
                  <input
                    type="text"
                    placeholder="예: 김철수"
                    value={student.parentName}
                    onChange={(e) => setStudent((prev) => ({ ...prev, parentName: e.target.value }))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    사용 교재
                  </label>
                  <select
                    value={student.courseSubject}
                    onChange={(e) => setStudent((prev) => ({ ...prev, courseSubject: e.target.value }))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                  >
                    <option value="">미정 (나중에 선택)</option>
                    {textbooks.map((tb) => (
                      <option key={tb.id} value={tb.title}>
                        {tb.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    월 수강료
                  </label>
                  <CurrencyInput
                    value={student.tuitionFee}
                    onChange={(val) => setStudent((prev) => ({ ...prev, tuitionFee: val }))}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  매월 수납일 (등록일 기준 자동 설정)
                </label>
                <select
                  value={student.paymentDay ?? dayOfMonthFromIso(todayIsoLocal())}
                  onChange={(e) => setStudent((prev) => ({ ...prev, paymentDay: Number(e.target.value) }))}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                >
                  {Array.from({ length: 31 }, (_, idx) => idx + 1).map((d) => (
                    <option key={d} value={d}>
                      매월 {d}일 납부
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* STEP 5: 시간표 첫 배치 */}
          {step === 5 && (() => {
            const selectedDays =
              placement.daysOfWeek && placement.daysOfWeek.length > 0
                ? placement.daysOfWeek
                : [placement.dayOfWeek];
            const targetRoom = placement.room || rooms[0]?.name || '피아노 1실';

            const togglePlacementDay = (day: string) => {
              const exists = selectedDays.includes(day);
              if (exists && selectedDays.length <= 1) return;
              const nextDays = exists
                ? selectedDays.filter((d) => d !== day)
                : [...selectedDays, day].sort(
                    (a, b) => hours.operatingDays.indexOf(a) - hours.operatingDays.indexOf(b)
                  );
              const nextDayTimes = { ...(placement.dayTimes || {}) };
              if (!exists && !nextDayTimes[day]) {
                nextDayTimes[day] = placement.startTime || timeSlots[0] || '14:00';
              }
              setPlacement((prev) => ({
                ...prev,
                daysOfWeek: nextDays,
                dayOfWeek: nextDays[0],
                dayTimes: nextDayTimes,
              }));
            };

            return (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    5단계: 방금 등록한 원생을 주기적 시간표에 배치해 보세요
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {student.name || '원생'}의 주간 정규 레슨 요일(복수 선택 가능)과 30분 단위 시작 시간을 배정합니다.
                  </p>
                </div>

                {/* 요일 다중 선택 */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    수업 요일 (여러 요일 선택 가능)
                  </label>
                  <div className="flex gap-2 flex-wrap">
                    {hours.operatingDays.map((day) => {
                      const isSelected = selectedDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => togglePlacementDay(day)}
                          className={`w-11 h-11 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-slate-900 text-white border-2 border-slate-900'
                              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 선택된 요일별 30분 단위 시작 시간 */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-700">
                      요일별 레슨 시작 시간 (30분 단위)
                    </label>
                    {selectedDays.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const baseTime =
                            placement.dayTimes?.[selectedDays[0]] || placement.startTime || timeSlots[0] || '14:00';
                          const synced: Record<string, string> = {};
                          for (const d of selectedDays) synced[d] = baseTime;
                          setPlacement((prev) => ({ ...prev, startTime: baseTime, dayTimes: synced }));
                        }}
                        className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        첫 요일 시간으로 통일
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedDays.map((day) => {
                      const dayTime = placement.dayTimes?.[day] || placement.startTime || timeSlots[0] || '14:00';
                      return (
                        <div
                          key={day}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70"
                        >
                          <span className="text-xs font-bold text-slate-800">{day}요일</span>
                          <select
                            value={dayTime}
                            onChange={(e) => {
                              const nextTime = e.target.value;
                              setPlacement((prev) => ({
                                ...prev,
                                startTime: day === selectedDays[0] ? nextTime : prev.startTime,
                                dayTimes: { ...(prev.dayTimes || {}), [day]: nextTime },
                              }));
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                          >
                            {timeSlots.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 강의실 선택 */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    배정 강의실
                  </label>
                  <select
                    value={targetRoom}
                    onChange={(e) => setPlacement((prev) => ({ ...prev, room: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 배정 미리보기 카드 */}
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold text-blue-600">배정 예정 주기 수업</span>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {student.name || '원생'} ·{' '}
                      {selectedDays
                        .map((d) => `${d} ${placement.dayTimes?.[d] || placement.startTime}`)
                        .join(', ')}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {student.courseSubject || '교재 미정'} ({hours.lessonDurationMinutes}분 레슨) · {targetRoom}
                    </div>
                  </div>
                  <span className="text-2xl">🎹</span>
                </div>
              </div>
            );
          })()}

          {/* STEP 6: 완료 축하 화면 */}
          {step === 6 && (
            <div style={{ textAlign: 'center', padding: '16px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: '#dcfce7',
                  color: '#15803d',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <span style={{ fontSize: '12px', color: '#4f46e5', fontWeight: 700, letterSpacing: '0.05em' }}>
                  ONBOARDING COMPLETE!
                </span>
                <h3 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', margin: '4px 0 8px 0' }}>
                  축하합니다! 우리 학원 기본 세팅이 끝났습니다
                </h3>
                <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '440px', margin: '0 auto', lineHeight: 1.5 }}>
                  운영 시간표와 첫 원생 배치가 완료되었습니다. 이제 메인 대시보드에서 오늘 등원 출결 체크와 원비 수납을 편리하게 시작해 보세요!
                </p>
              </div>

              <div
                style={{
                  width: '100%',
                  maxWidth: '460px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '16px',
                  textAlign: 'left',
                  fontSize: '13px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>운영 시간:</span>
                  <strong style={{ color: '#0f172a' }}>
                    {hours.operatingDays.join(', ')} {hours.startTime}~{hours.endTime} ({hours.lessonDurationMinutes}분 레슨)
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>강의실:</span>
                  <strong style={{ color: '#0f172a' }}>{rooms.length}개 ({rooms.map((r) => r.name).join(', ')})</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>등록된 교재:</span>
                  <strong style={{ color: '#0f172a' }}>{textbooks.length}권</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>첫 원생:</span>
                  <strong style={{ color: '#0f172a' }}>
                    {student.name} ({[formatBirthDateWithAge(student.birthDate), formatCurrency(student.tuitionFee ?? 0)].filter(Boolean).join(', ')})
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>첫 수업 배치:</span>
                  <strong style={{ color: '#4f46e5' }}>
                    매주 {(placement.daysOfWeek || [placement.dayOfWeek]).map((d) => `${d} ${placement.dayTimes?.[d] || placement.startTime}`).join(', ')}
                  </strong>
                </div>
              </div>

              {/* 구멍 1번 해결: 온보딩 직후 기존 원생 엑셀 대량 등록 연결 배너 */}
              <div
                style={{
                  width: '100%',
                  maxWidth: '460px',
                  background: 'linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%)',
                  border: '1px solid #c7d2fe',
                  borderRadius: '16px',
                  padding: '16px',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div>
                  <p style={{ fontSize: '13px', fontWeight: 800, color: '#312e81', margin: 0 }}>
                    기존 원생 명단(엑셀)이 있으신가요?
                  </p>
                  <p style={{ fontSize: '12px', color: '#4338ca', margin: '4px 0 0 0' }}>
                    엑셀 파일이나 표를 복사해 한 번에 50명 이상 등록하고 시간표에 배정하세요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBulkImportOpen(true)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: 'none',
                    background: '#4f46e5',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    boxShadow: '0 2px 4px rgba(79, 70, 229, 0.2)',
                  }}
                >
                  엑셀 대량 등록 →
                </button>
              </div>
            </div>
          )}

        {/* 하단 네비게이션 액션 버튼 */}
      </OnboardingWizardShell>

      {/* 엑셀 복사/붙여넣기 대량 등록 모달 연동 */}
      {isBulkImportOpen && (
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
      )}

      {/* 대량 등록된 원생 시간표 일괄 배정 모달 연동 (구멍 1 -> 2번 자연 연계) */}
      {isBulkScheduleModalOpen && (
        <BulkScheduleAssignModal
          isOpen={true}
          onClose={() => setIsBulkScheduleModalOpen(false)}
          selectedStudents={importedStudents}
          onAssigned={(msg) => {
            showToast(msg, 'success');
            setIsBulkScheduleModalOpen(false);
          }}
        />
      )}
    </>
  );
};
