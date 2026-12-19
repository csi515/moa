import type { MakeupItem } from './types';
import { weekdayFromIsoDate } from '@/shared/utils/weekdayKo';

export interface ExpectedCustomerRef {
  id: string;
  name: string;
  status?: string;
  classIds?: string[];
}

export interface ExpectedClassRef {
  id: string;
  name?: string;
  startTime?: string;
  endTime?: string;
  daysOfWeek: string[];
}

export interface ExpectedTemporaryMoveRef {
  id?: string;
  studentId: string;
  originalDay: string;
  originalStartTime: string;
  targetDay: string;
  targetStartTime: string;
  targetDate: string;
  weekStartDate?: string;
}

export interface ExpectedStudentOnDate<
  TStudent extends ExpectedCustomerRef = ExpectedCustomerRef,
  TClass extends ExpectedClassRef = ExpectedClassRef,
> {
  student: TStudent;
  /** 해당 요일에 배정된 반(시간표) + 당일 예약된 보강 */
  classes: TClass[];
  /** 가장 빠른 시작 시각 (정렬·표시용) */
  earliestStart: string;
}

function isSameMondayWeek(aIso: string, bIso: string): boolean {
  const [ay, am, ad] = aIso.split('-').map(Number);
  const [by, bm, bd] = bIso.split('-').map(Number);
  if (!ay || !am || !ad || !by || !bm || !bd) return aIso === bIso;
  const aDate = new Date(ay, am - 1, ad);
  const bDate = new Date(by, bm - 1, bd);
  const aMon = new Date(aDate);
  aMon.setDate(aDate.getDate() - ((aDate.getDay() + 6) % 7));
  const bMon = new Date(bDate);
  bMon.setDate(bDate.getDate() - ((bDate.getDay() + 6) % 7));
  return (
    aMon.getFullYear() === bMon.getFullYear() &&
    aMon.getMonth() === bMon.getMonth() &&
    aMon.getDate() === bMon.getDate()
  );
}

function temporaryMoveAsClass(move: ExpectedTemporaryMoveRef): ExpectedClassRef {
  return {
    id: `temp_move:${move.id || move.studentId}:${move.targetDate}`,
    name: `임시이동 · ${move.originalDay} ${move.originalStartTime}`,
    daysOfWeek: [move.targetDay],
    startTime: move.targetStartTime,
    endTime: '',
  };
}

/**
 * ClassItem에는 특정일 휴강/시간변경/학생 단독 예외 필드가 없다.
 * 지원하는 one-off는 보강(MakeupItem.scheduled) 및 주간 임시 이동(TemporaryMove)이며, 정규 요일 반복은 그대로 사용한다.
 */
export function getExpectedStudentsOnDate<
  TStudent extends ExpectedCustomerRef,
  TClass extends ExpectedClassRef,
>(
  dateIso: string,
  students: TStudent[],
  classes: TClass[],
  options?: { makeups?: MakeupItem[]; temporaryMoves?: ExpectedTemporaryMoveRef[] }
): ExpectedStudentOnDate<TStudent, TClass>[] {
  const day = weekdayFromIsoDate(dateIso);
  const classById = new Map(classes.map((c) => [c.id, c]));
  const byStudent = new Map<string, ExpectedStudentOnDate<TStudent, TClass>>();
  const activeWeekMoves = (options?.temporaryMoves || []).filter((m) =>
    isSameMondayWeek(dateIso, m.targetDate || m.weekStartDate || '')
  );

  for (const student of students) {
    if (student.status !== 'active') continue;
    const studentMovesOut = activeWeekMoves.filter(
      (m) => m.studentId === student.id && m.originalDay === day
    );
    const matched: TClass[] = [];
    for (const classId of student.classIds || []) {
      const cls = classById.get(classId);
      if (!cls) continue;
      if (!cls.daysOfWeek.includes(day)) continue;
      if (
        studentMovesOut.some(
          (m) => !m.originalStartTime || m.originalStartTime === (cls.startTime || '')
        )
      ) {
        continue;
      }
      matched.push(cls);
    }
    if (matched.length === 0) continue;
    matched.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
    byStudent.set(student.id, {
      student,
      classes: matched,
      earliestStart: matched[0]?.startTime || '99:99',
    });
  }

  const studentById = new Map(students.map((s) => [s.id, s]));
  for (const makeup of options?.makeups || []) {
    if (makeup.status !== 'scheduled' || makeup.makeUpDate !== dateIso) continue;
    const student = studentById.get(makeup.studentId);
    if (!student || student.status !== 'active') continue;
    const slot = makeupAsClass(makeup) as unknown as TClass;
    const existing = byStudent.get(student.id);
    if (existing) {
      if (existing.classes.some((c) => c.id === slot.id)) continue;
      existing.classes = [...existing.classes, slot].sort((a, b) =>
        (a.startTime || '').localeCompare(b.startTime || '')
      );
      existing.earliestStart = existing.classes[0]?.startTime || existing.earliestStart;
      continue;
    }
    byStudent.set(student.id, {
      student,
      classes: [slot],
      earliestStart: slot.startTime || '99:99',
    });
  }

  for (const move of activeWeekMoves) {
    const effectiveTargetDate = move.targetDate || move.weekStartDate || '';
    if (effectiveTargetDate !== dateIso) continue;
    const student = studentById.get(move.studentId);
    if (!student || student.status !== 'active') continue;
    const slot = temporaryMoveAsClass(move) as unknown as TClass;
    const existing = byStudent.get(student.id);
    if (existing) {
      if (existing.classes.some((c) => c.id === slot.id)) continue;
      existing.classes = [...existing.classes, slot].sort((a, b) =>
        (a.startTime || '').localeCompare(b.startTime || '')
      );
      existing.earliestStart = existing.classes[0]?.startTime || existing.earliestStart;
      continue;
    }
    byStudent.set(student.id, {
      student,
      classes: [slot],
      earliestStart: slot.startTime || '99:99',
    });
  }

  return Array.from(byStudent.values()).sort((a, b) => {
    const t = a.earliestStart.localeCompare(b.earliestStart);
    if (t !== 0) return t;
    return a.student.name.localeCompare(b.student.name, 'ko');
  });
}

export function makeupAsClass(makeup: MakeupItem): ExpectedClassRef & {
  teacherId: string;
  teacherName: string;
  capacity: number;
  room: string;
} {
  return {
    id: `makeup:${makeup.attendanceId}`,
    name: makeup.className ? `보강 · ${makeup.className}` : '보강',
    teacherId: makeup.makeUpTeacherId || '',
    teacherName: makeup.makeUpTeacherName || '',
    daysOfWeek: [],
    startTime: makeup.makeUpStartTime || '',
    endTime: makeup.makeUpEndTime || '',
    capacity: 1,
    room: makeup.makeUpRoom || '',
  };
}

/** 출결 행 부제 — 시간·반 이름 */
export function formatExpectedScheduleLabel(classes: ExpectedClassRef[]): string {
  if (classes.length === 0) return '';
  return classes
    .map((c) => {
      const time = c.startTime || '';
      const name = c.name?.trim();
      if (time && name) return `${time} ${name}`;
      return time || name || '';
    })
    .filter(Boolean)
    .join(' · ');
}
