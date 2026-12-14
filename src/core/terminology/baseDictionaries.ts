import type { TerminologyDictionary } from './types';

/**
 * 학원/교육 도메인 전용 용어 사전.
 * piano 또는 education 카테고리 업종에서 사용됩니다.
 */
export const ACADEMY_TERMINOLOGY_DICTIONARY: TerminologyDictionary = {
  customer: {
    singular: '학생',
    plural: '학생',
    management: '학생 관리',
    section: '학생',
    add: '학생 등록',
    search: '학생 검색',
    statusActive: '재원',
    statusPaused: '휴원',
    statusWithdrawn: '퇴원',
  },
  contact: {
    singular: '학부모',
    plural: '학부모',
    management: '학부모 관리',
  },
  staff: {
    singular: '선생님',
    plural: '선생님',
    management: '선생님 관리',
    section: '선생님',
  },
  service: {
    singular: '수업',
    plural: '수업',
    management: '수업 관리',
    section: '수업',
  },
  schedule: {
    singular: '일정',
    plural: '일정',
    management: '시간표',
    section: '일정',
  },
  attendance: {
    noun: '출결',
    checkIn: '등원',
    checkOut: '하원',
  },
  billing: {
    fee: '수강료',
    unpaid: '미납 수강료',
    pass: '수강권',
    payment: '수납',
  },
  facility: {
    place: '학원',
    owner: '원장',
    room: '강의실',
  },
};

/**
 * 기본 용어 사전 (중립적 범용 사업장 사전).
 * 특정 업종이 지정되지 않은 상태(초기 상태/미선택)에서
 * 특정 업종(학원 등)에 편향되지 않은 안전한 범용 어휘를 제공합니다.
 */
export const DEFAULT_TERMINOLOGY_DICTIONARY: TerminologyDictionary = {
  customer: {
    singular: '고객',
    plural: '고객',
    management: '고객 관리',
    section: '고객',
    add: '고객 등록',
    search: '고객 검색',
    statusActive: '이용중',
    statusPaused: '정지',
    statusWithdrawn: '종료',
  },
  contact: {
    singular: '연락처',
    plural: '연락처',
    management: '연락처 관리',
  },
  staff: {
    singular: '직원',
    plural: '직원',
    management: '직원 관리',
    section: '직원',
  },
  service: {
    singular: '서비스',
    plural: '서비스',
    management: '서비스 관리',
    section: '서비스',
  },
  schedule: {
    singular: '일정',
    plural: '일정',
    management: '일정',
    section: '일정',
  },
  attendance: {
    noun: '출입',
    checkIn: '입실',
    checkOut: '퇴실',
  },
  billing: {
    fee: '이용료',
    unpaid: '미납금',
    pass: '이용권',
    payment: '결제',
  },
  facility: {
    place: '사업장',
    owner: '대표',
    room: '공간',
  },
};


export const DEFAULT_EN_TERMINOLOGY_DICTIONARY: TerminologyDictionary = {
  customer: {
    singular: 'Student',
    plural: 'Students',
    management: 'Student Management',
    section: 'Students',
    add: 'Enroll Student',
    search: 'Search Students',
    statusActive: 'Active',
    statusPaused: 'On Hold',
    statusWithdrawn: 'Withdrawn',
  },
  contact: {
    singular: 'Parent/Guardian',
    plural: 'Parents/Guardians',
    management: 'Parent Management',
  },
  staff: {
    singular: 'Instructor',
    plural: 'Instructors',
    management: 'Staff Management',
    section: 'Staff',
  },
  service: {
    singular: 'Class',
    plural: 'Classes',
    management: 'Class Management',
    section: 'Classes',
  },
  schedule: {
    singular: 'Schedule',
    plural: 'Schedules',
    management: 'Timetable',
    section: 'Schedule',
  },
  attendance: {
    noun: 'Attendance',
    checkIn: 'Check-in',
    checkOut: 'Check-out',
  },
  billing: {
    fee: 'Tuition Fee',
    unpaid: 'Unpaid Tuition',
    pass: 'Membership Pass',
    payment: 'Payment',
  },
  facility: {
    place: 'Academy',
    owner: 'Director',
    room: 'Classroom',
  },
};

/**
 * 피아노/학원 외 일반 사업장용 중립 기본 사전.
 * 비학원 업종에 학원·원장·학생·수강료 용어가 잘못 노출되는 것을 방지합니다.
 */
export const GENERIC_BUSINESS_TERMINOLOGY_DICTIONARY: TerminologyDictionary = {
  customer: {
    singular: '고객',
    plural: '고객',
    management: '고객 관리',
    section: '고객',
    add: '고객 등록',
    search: '고객 검색',
    statusActive: '이용중',
    statusPaused: '정지',
    statusWithdrawn: '종료',
  },
  contact: {
    singular: '연락처',
    plural: '연락처',
    management: '연락처 관리',
  },
  staff: {
    singular: '직원',
    plural: '직원',
    management: '직원 관리',
    section: '직원',
  },
  service: {
    singular: '서비스',
    plural: '서비스',
    management: '서비스 관리',
    section: '서비스',
  },
  schedule: {
    singular: '일정',
    plural: '일정',
    management: '일정',
    section: '일정',
  },
  attendance: {
    noun: '출입',
    checkIn: '입실',
    checkOut: '퇴실',
  },
  billing: {
    fee: '이용료',
    unpaid: '미납금',
    pass: '이용권',
    payment: '결제',
  },
  facility: {
    place: '사업장',
    owner: '대표',
    room: '공간',
  },
};
