import { calculateFullAge, dayOfMonthFromIso, todayIsoLocal } from '@/shared/utils/localDate';

/**
 * 피아노 신규 원장님을 위한 3분 학원 세팅 온보딩 마법사 도메인 헬퍼
 */

export interface OnboardingOperatingHours {
  operatingDays: string[]; // ['월', '화', '수', '목', '금']
  startTime: string; // '13:00'
  endTime: string; // '19:00'
  lessonDurationMinutes: number; // 50
}

export interface OnboardingStudentDraft {
  name: string;
  birthDate: string;
  grade?: string;
  parentName?: string;
  parentPhone: string;
  courseSubject: string;
  tuitionFee: number;
  paymentDay?: number;
}

export interface OnboardingTimetablePlacement {
  dayOfWeek: string; // '월' (단일/기본 호환)
  startTime: string; // '14:00' (단일/기본 호환)
  daysOfWeek?: string[]; // 다중 선택 요일
  dayTimes?: Record<string, string>; // 요일별 시작 시간
  room?: string;
  teacherName?: string;
}

export interface OnboardingWizardState {
  currentStep: 1 | 2 | 3 | 4; // 1: 운영시간, 2: 첫원생, 3: 시간표, 4: 완료
  operatingHours: OnboardingOperatingHours;
  studentDraft: OnboardingStudentDraft;
  placementDraft: OnboardingTimetablePlacement;
  isCompleted: boolean;
}

export const DEFAULT_OPERATING_HOURS: OnboardingOperatingHours = {
  operatingDays: ['월', '화', '수', '목', '금'],
  startTime: '13:00',
  endTime: '19:00',
  lessonDurationMinutes: 50,
};

export const DEFAULT_STUDENT_DRAFT: OnboardingStudentDraft = {
  name: '',
  birthDate: '',
  parentName: '',
  parentPhone: '',
  courseSubject: '',
  tuitionFee: 180000,
  paymentDay: dayOfMonthFromIso(todayIsoLocal()),
};

export const DEFAULT_PLACEMENT_DRAFT: OnboardingTimetablePlacement = {
  dayOfWeek: '월',
  startTime: '14:00',
  daysOfWeek: ['월'],
  dayTimes: { 월: '14:00' },
  teacherName: '원장님',
};

/**
 * 온보딩 마법사 상태를 로컬스토리지에서 로드
 */
export function getOnboardingStorageKey(organizationId?: string): string {
  return `moa_piano_onboarding_wizard_${organizationId || 'default'}`;
}

/**
 * 1단계 운영시간 유효성 검사
 */
export function validateOperatingHours(hours: OnboardingOperatingHours): { isValid: boolean; message?: string } {
  if (hours.operatingDays.length === 0) {
    return { isValid: false, message: '최소 1개 이상의 운영 요일을 선택해 주세요.' };
  }
  if (!hours.startTime || !hours.endTime) {
    return { isValid: false, message: '시작 시간과 종료 시간을 입력해 주세요.' };
  }
  if (hours.startTime >= hours.endTime) {
    return { isValid: false, message: '종료 시간은 시작 시간보다 늦어야 합니다.' };
  }
  return { isValid: true };
}

/**
 * 2단계 첫 원생 정보 유효성 검사
 */
export function validateStudentDraft(student: OnboardingStudentDraft): { isValid: boolean; message?: string } {
  const cleanName = student.name.trim();
  if (!cleanName) {
    return { isValid: false, message: '원생 이름을 입력해 주세요.' };
  }
  if (student.birthDate?.trim() && calculateFullAge(student.birthDate) === null) {
    return { isValid: false, message: '올바른 생년월일(YYYY-MM-DD)을 입력해 주세요.' };
  }
  const cleanPhone = student.parentPhone.replace(/[^0-9]/g, '');
  if (!cleanPhone || cleanPhone.length < 9) {
    return { isValid: false, message: '올바른 학부모 연락처를 입력해 주세요.' };
  }
  if (student.tuitionFee < 0) {
    return { isValid: false, message: '수강료는 0원 이상이어야 합니다.' };
  }
  return { isValid: true };
}

/**
 * 3단계 시간표 배치 정보 유효성 검사
 */
export function validatePlacementDraft(placement: OnboardingTimetablePlacement): { isValid: boolean; message?: string } {
  const days =
    placement.daysOfWeek && placement.daysOfWeek.length > 0
      ? placement.daysOfWeek
      : placement.dayOfWeek
      ? [placement.dayOfWeek]
      : [];
  if (days.length === 0) {
    return { isValid: false, message: '수업 요일을 최소 1개 이상 선택해 주세요.' };
  }
  for (const day of days) {
    const t = placement.dayTimes?.[day] || placement.startTime;
    if (!t) {
      return { isValid: false, message: `${day}요일 수업 시작 시간을 선택해 주세요.` };
    }
  }
  return { isValid: true };
}

/** 30분 단위 시각 옵션 생성 (예: 08:00 ~ 22:00) */
export function generateHalfHourTimeOptions(startHour: number, endHour: number): string[] {
  const slots: string[] = [];
  for (let min = startHour * 60; min <= endHour * 60; min += 30) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  }
  return slots;
}

/**
 * 운영 시간에 따른 선택 가능한 30분/50분 레슨 슬롯 목록 생성
 */
export function generateAvailableLessonTimeSlots(startTime: string, endTime: string, stepMinutes: number = 60): string[] {
  const [startH, startM] = startTime.split(':').map(Number);
  const [endH, endM] = endTime.split(':').map(Number);

  let currentMin = (startH || 13) * 60 + (startM || 0);
  const endMin = (endH || 19) * 60 + (endM || 0);

  const slots: string[] = [];
  while (currentMin < endMin) {
    const h = Math.floor(currentMin / 60);
    const m = currentMin % 60;
    slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    currentMin += stepMinutes;
  }
  return slots;
}
