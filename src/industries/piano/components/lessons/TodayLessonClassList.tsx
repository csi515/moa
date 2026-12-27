import { useCallback, useMemo, useState, type FC, type MouseEvent, type DragEvent } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  MapPin,
  Users,
  XCircle,
  FileText,
  Edit3,
  RotateCcw,
  Sparkles,
  BookOpen,
  Ticket,
} from 'lucide-react';
import { AttendanceBadge } from '@/shared/components/ui/AttendanceBadge';
import { StatusBadge } from '@/shared/components/ui';
import { TodayLessonStudentRow } from './TodayLessonStudentRow';
import type { AttendanceRecord, AttendanceStatus } from '@/capabilities/attendance/domain/types';
import type { ClassItem } from '@/types/classItem';
import type { LessonRecord } from '@/core/lessons/types';
import type { Student } from '@/types/customer';
import type { DayOfWeek } from '@/core/staff/workWindow';
import type { StudentUnpaidBadgeInfo } from '@/capabilities/billing/studentBillingStatusHelpers';
import type { TemporaryMoveRecord } from '@/capabilities/scheduling';

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: '출석',
  late: '지각',
  early_leave: '조퇴',
  absent: '결석',
  make_up: '보강',
};

export type TodayLessonSessionTarget = {
  student: Student;
  classItem: ClassItem;
};

export interface TodayLessonClassListProps {
  classes: ClassItem[];
  students: Student[];
  currentHm: string;
  uncheckedOnly: boolean;
  findAttendance: (studentId: string, classId: string) => AttendanceRecord | undefined;
  findLesson: (studentId: string, classId: string) => LessonRecord | undefined;
  onOpenSession: (target: TodayLessonSessionTarget) => void;
  onQuickStatus: (
    e: MouseEvent,
    student: Student,
    classItem: ClassItem,
    status: 'present' | 'absent'
  ) => void;
  unpaidBadgeMap?: Record<string, StudentUnpaidBadgeInfo | null>;
  onOpenBilling?: (student: Student) => void;
  temporaryMoves?: TemporaryMoveRecord[];
  todayKoreanDay?: DayOfWeek;
  onQuickMoveRequest?: (student: Student, fromClass: ClassItem) => void;
  onDropMove?: (studentId: string, fromClassId: string, targetClass: ClassItem) => void;
  onDropSwap?: (
    sourceStudentId: string,
    sourceClassId: string,
    targetStudent: Student,
    targetClass: ClassItem
  ) => void;
  onRevertMove?: (moveId: string) => void;
  onOpenIssueMakeupToken?: (student: Student, date: string) => void;
  makeupTokensMap?: Record<string, { daysRemaining: number } | null>;
}

export const TodayLessonClassList: FC<TodayLessonClassListProps> = ({
  classes,
  students,
  currentHm,
  uncheckedOnly,
  findAttendance,
  findLesson,
  onOpenSession,
  onQuickStatus,
  unpaidBadgeMap = {},
  onOpenBilling,
  temporaryMoves = [],
  todayKoreanDay,
  onQuickMoveRequest,
  onDropMove,
  onDropSwap,
  onRevertMove,
  onOpenIssueMakeupToken,
  makeupTokensMap = {},
}) => {
  const [dragOverClassId, setDragOverClassId] = useState<string | null>(null);
  const [dragOverStudentId, setDragOverStudentId] = useState<string | null>(null);

  const handleDragStart = useCallback(
    (e: DragEvent, student: Student, fromClass: ClassItem) => {
      e.dataTransfer.setData(
        'text/plain',
        JSON.stringify({
          studentId: student.id,
          studentName: student.name,
          fromClassId: fromClass.id,
          fromStartTime: fromClass.startTime,
        })
      );
      e.dataTransfer.effectAllowed = 'move';
    },
    []
  );

  const handleDragOver = (e: DragEvent, classId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverClassId !== classId) {
      setDragOverClassId(classId);
    }
  };

  const handleDragLeave = (classId: string) => {
    if (dragOverClassId === classId) {
      setDragOverClassId(null);
    }
  };

  const handleDropClass = (e: DragEvent, targetClass: ClassItem) => {
    e.preventDefault();
    setDragOverClassId(null);
    setDragOverStudentId(null);
    const dataStr = e.dataTransfer.getData('text/plain');
    if (!dataStr) return;
    try {
      const data = JSON.parse(dataStr);
      if (data.studentId && data.fromClassId !== targetClass.id) {
        onDropMove?.(data.studentId, data.fromClassId, targetClass);
      }
    } catch {
      // ignore JSON parse error
    }
  };

  // 엣지 7번: 학생 카드 위에 직접 드롭했을 때의 Swap(맞교환) 처리
  const handleDropOnStudentCard = useCallback(
    (e: DragEvent, targetStudent: Student, targetClass: ClassItem) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOverClassId(null);
      setDragOverStudentId(null);

      const dataStr = e.dataTransfer.getData('text/plain');
      if (!dataStr) return;
      try {
        const data = JSON.parse(dataStr);
        if (data.studentId && data.studentId !== targetStudent.id) {
          if (onDropSwap && data.fromClassId !== targetClass.id) {
            onDropSwap(data.studentId, data.fromClassId, targetStudent, targetClass);
            return;
          }
          // 동일 반이거나 Swap 미지원 시 일반 클래스 이동으로 위임
          if (data.fromClassId !== targetClass.id) {
            onDropMove?.(data.studentId, data.fromClassId, targetClass);
          }
        }
      } catch {
        // ignore
      }
    },
    [onDropSwap, onDropMove]
  );

  const handleDragOverStudent = useCallback(
    (e: DragEvent<HTMLLIElement>, studentId: string) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOverStudentId((prev) => (prev === studentId ? prev : studentId));
    },
    []
  );

  const handleDragLeaveStudent = useCallback((studentId: string) => {
    setDragOverStudentId((prev) => (prev === studentId ? null : prev));
  }, []);

  const studentsById = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const studentsByClassId = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (const s of students) {
      if (!s.classIds) continue;
      for (const cid of s.classIds) {
        const list = map.get(cid);
        if (list) list.push(s);
        else map.set(cid, [s]);
      }
    }
    return map;
  }, [students]);

  const incomingMovesByTargetTime = useMemo(() => {
    const map = new Map<string, TemporaryMoveRecord[]>();
    if (!todayKoreanDay) return map;
    for (const m of temporaryMoves) {
      if (m.targetDay !== todayKoreanDay || !m.targetStartTime) continue;
      const list = map.get(m.targetStartTime);
      if (list) list.push(m);
      else map.set(m.targetStartTime, [m]);
    }
    return map;
  }, [temporaryMoves, todayKoreanDay]);

  const movedOutByStudentTime = useMemo(() => {
    const map = new Map<string, TemporaryMoveRecord>();
    if (!todayKoreanDay) return map;
    for (const m of temporaryMoves) {
      if (m.originalDay !== todayKoreanDay || !m.originalStartTime) continue;
      map.set(`${m.studentId}::${m.originalStartTime}`, m);
    }
    return map;
  }, [temporaryMoves, todayKoreanDay]);

  return (
    <div className="space-y-3">
      {uncheckedOnly && (
        <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
          아직 출결이 없는 학생만 표시합니다.
        </p>
      )}
      {classes.map((cls) => {
        // 정규 등록 학생
        const enrolled = studentsByClassId.get(cls.id) ?? [];
        const enrolledIds = new Set(enrolled.map((s) => s.id));

        // 오늘 이 슬롯으로 임시 이동해 온 학생 목록 (targetDay === todayKoreanDay && targetStartTime === cls.startTime)
        const incomingMoves = (cls.startTime ? incomingMovesByTargetTime.get(cls.startTime) : undefined)?.filter(
          (m) => !enrolledIds.has(m.studentId)
        ) ?? [];

        const incomingStudents = incomingMoves
          .map((m) => {
            const st = studentsById.get(m.studentId);
            return st ? { student: st, tempRecord: m } : null;
          })
          .filter((item): item is { student: Student; tempRecord: TemporaryMoveRecord } => item !== null);

        // 표시 대상 정규 학생 중 오늘 다른 곳으로 이동한 학생 파악
        const regularWithMoves = enrolled.map((student) => {
          const movedOut = cls.startTime
            ? movedOutByStudentTime.get(`${student.id}::${cls.startTime}`)
            : undefined;
          return { student, movedOut };
        });

        const activeEnrolledCount =
          regularWithMoves.filter((item) => !item.movedOut).length + incomingStudents.length;

        const classDone =
          regularWithMoves.filter(
            (item) => !item.movedOut && !!findAttendance(item.student.id, cls.id)
          ).length +
          incomingStudents.filter(
            (item) => !!findAttendance(item.student.id, cls.id)
          ).length;

        const isNow =
          !!cls.startTime &&
          !!cls.endTime &&
          cls.startTime <= currentHm &&
          currentHm < cls.endTime;
        const isNext =
          !isNow &&
          !!cls.startTime &&
          cls.startTime > currentHm &&
          classes.find((c) => c.startTime && c.startTime > currentHm)?.id === cls.id;

        const isDropTarget = dragOverClassId === cls.id;

        return (
          <section
            key={cls.id}
            onDragOver={(e) => handleDragOver(e, cls.id)}
            onDragLeave={() => handleDragLeave(cls.id)}
            onDrop={(e) => handleDropClass(e, cls)}
            className={`rounded-2xl border bg-white overflow-hidden shadow-xs transition-all ${
              isDropTarget
                ? 'ring-2 ring-slate-900 border-slate-300 bg-slate-50/20 shadow-md'
                : isNow
                  ? 'border-slate-300 ring-1 ring-slate-200'
                  : isNext
                    ? 'border-emerald-200'
                    : 'border-slate-200'
            }`}
          >
            <div
              className={`px-3 sm:px-4 py-2.5 flex items-center justify-between gap-3 ${
                isDropTarget
                  ? 'bg-slate-100/70'
                  : isNow
                    ? 'bg-slate-50'
                    : isNext
                      ? 'bg-emerald-50/70'
                      : 'bg-slate-50/80'
              }`}
            >
              <div className="min-w-0 flex items-start gap-3">
                <div className="shrink-0 w-14 text-center">
                  <p className="font-mono text-sm font-black text-slate-700">{cls.startTime}</p>
                  <p className="text-xs text-slate-400 tabular-nums">~{cls.endTime}</p>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-bold text-slate-900 truncate">{cls.name}</p>
                    {isNow && (
                      <span className="text-[11px] font-black px-1.5 py-0.5 rounded bg-slate-900 text-white">
                        진행 중
                      </span>
                    )}
                    {isNext && (
                      <span className="text-[11px] font-black px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                        다음
                      </span>
                    )}
                    {isDropTarget && (
                      <span className="text-[11px] font-black px-1.5 py-0.5 rounded bg-slate-900 text-white animate-pulse">
                        여기에 놓아 이동
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-0.5">
                      <MapPin className="w-3 h-3" />
                      {cls.room}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Users className="w-3 h-3" />
                      {classDone}/{activeEnrolledCount}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {enrolled.length === 0 && incomingStudents.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">배정된 학생이 없습니다</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {/* 1. 정규 배정 학생 목록 */}
                {regularWithMoves
                  .filter(({ student, movedOut }) => {
                    if (uncheckedOnly && !movedOut) {
                      return !findAttendance(student.id, cls.id);
                    }
                    return true;
                  })
                  .map(({ student, movedOut }) => {
                    const att = findAttendance(student.id, cls.id);
                    const lesson = findLesson(student.id, cls.id);
                    const done = !!att;
                    const isStudentSwapTarget = dragOverStudentId === student.id;

                    // A. 오늘 다른 시간대로 임시 이동된 경우
                    if (movedOut) {
                      return (
                        <li key={student.id} className="bg-slate-50/60 opacity-80">
                          <div className="flex items-center justify-between gap-2 px-3 py-2.5 min-h-[56px]">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="font-bold text-slate-700 truncate line-through decoration-slate-400">
                                    {student.name}
                                  </p>
                                  <StatusBadge status="warning" size="sm">
                                    오늘 {movedOut.targetStartTime}으로 임시 변경
                                  </StatusBadge>
                                  {movedOut.isSwap && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700">
                                      시간 맞교환
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                  {movedOut.memo || '정규 시간표는 유지되며 오늘만 임시 이동되었습니다.'}
                                </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRevertMove?.(movedOut.id)}
                              className="shrink-0 min-h-[44px] px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                              title="원래 시간대로 복구"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                              <span>원복</span>
                            </button>
                          </div>
                        </li>
                      );
                    }

                    // B. 정상 수강 중인 학생 (엣지 5번: 출결 완료 후에도 draggable 지원!)
                    return (
                      <TodayLessonStudentRow
                        key={student.id}
                        student={student}
                        cls={cls}
                        att={att}
                        lesson={lesson}
                        unpaidBadge={unpaidBadgeMap[student.id]}
                        makeupToken={makeupTokensMap[student.id]}
                        isStudentSwapTarget={isStudentSwapTarget}
                        onDragStart={handleDragStart}
                        onDragOverStudent={handleDragOverStudent}
                        onDragLeaveStudent={handleDragLeaveStudent}
                        onDropOnStudentCard={handleDropOnStudentCard}
                        onOpenSession={onOpenSession}
                        onQuickStatus={onQuickStatus}
                        onOpenBilling={onOpenBilling}
                        onQuickMoveRequest={onQuickMoveRequest}
                        onOpenIssueMakeupToken={onOpenIssueMakeupToken}
                      />
                    );
                  })}

                {/* 2. 오늘 이 슬롯으로 임시 이동해 온 학생 목록 */}
                {incomingStudents
                  .filter(({ student }) => {
                    if (uncheckedOnly) {
                      return !findAttendance(student.id, cls.id);
                    }
                    return true;
                  })
                  .map(({ student, tempRecord }) => {
                    const att = findAttendance(student.id, cls.id);
                    const lesson = findLesson(student.id, cls.id);
                    const done = !!att;

                    return (
                      <li
                        key={`incoming_${student.id}`}
                        className="bg-slate-50/40 border-l-4 border-l-purple-500"
                      >
                        <div className="flex items-stretch gap-1 px-2 sm:px-3 py-2 min-h-[60px]">
                          <button
                            type="button"
                            onClick={() => onOpenSession({ student, classItem: cls })}
                            className="flex-1 text-left flex items-center gap-2.5 min-w-0 hover:bg-slate-100/50 active:bg-slate-100 rounded-xl px-1.5 py-1 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="font-bold text-slate-900 truncate">{student.name}</p>
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                  <Sparkles className="w-3 h-3 text-slate-800" />
                                  오늘 임시 ({tempRecord.originalStartTime} ➔ {cls.startTime})
                                </span>
                                {tempRecord.handoverNotes?.latestSong && (
                                  <span
                                    className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200"
                                    title={`진도: ${tempRecord.handoverNotes.progress || ''} | 전달: ${tempRecord.handoverNotes.teacherMemo || ''}`}
                                  >
                                    <BookOpen className="w-3 h-3 text-blue-600" />
                                    인수인계: {tempRecord.handoverNotes.latestSong}
                                  </span>
                                )}
                                {tempRecord.isSwap && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                    맞교환
                                  </span>
                                )}
                                {done && att && (
                                  <AttendanceBadge status={att.status} size="sm" />
                                )}
                              </div>
                              <p className="text-xs text-slate-500 truncate mt-0.5">
                                {lesson?.songTitle
                                  ? `🎵 ${lesson.songTitle}`
                                  : tempRecord.handoverNotes?.latestSong
                                  ? `🎵 ${tempRecord.handoverNotes.latestSong} (${tempRecord.handoverNotes.progress || '진도 인수인계'})`
                                  : tempRecord.memo
                                  ? `메모: ${tempRecord.memo}`
                                  : '임시 보강 참여 · 클릭하여 기록'}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0 pr-1">
                            {!done ? (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => onQuickStatus(e, student, cls, 'present')}
                                  className="min-h-[44px] min-w-[50px] px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                                  aria-label={`${student.name} 즉시 출석`}
                                >
                                  출석
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => onQuickStatus(e, student, cls, 'absent')}
                                  className="min-h-[44px] min-w-[44px] px-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-bold border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
                                  aria-label={`${student.name} 결석`}
                                >
                                  <XCircle className="w-4 h-4 mx-auto sm:hidden" />
                                  <span className="hidden sm:inline">결석</span>
                                </button>
                              </>
                            ) : (
                              <>
                                {att?.status === 'absent' && (
                                  makeupTokensMap[student.id] ? (
                                    <span
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-bold bg-slate-50 text-slate-700 border border-slate-200 shrink-0"
                                      title={`보강권 발급 완료 (D-${makeupTokensMap[student.id]!.daysRemaining}일 남음)`}
                                    >
                                      <Ticket className="w-3.5 h-3.5 text-slate-800" />
                                      <span>보강 D-{makeupTokensMap[student.id]!.daysRemaining}</span>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenIssueMakeupToken?.(student, att?.date || '');
                                      }}
                                      className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer inline-flex items-center gap-1 shrink-0"
                                      title="사전 결석 건에 대해 유효기간 30일 보강권 1회 발급"
                                      aria-label={`${student.name} 보강권 발급`}
                                    >
                                      <Ticket className="w-3.5 h-3.5 text-slate-800" />
                                      <span className="hidden sm:inline">보강권</span>
                                    </button>
                                  )
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenSession({ student, classItem: cls })}
                                  className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">노트</span>
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => onRevertMove?.(tempRecord.id)}
                              className="min-h-[44px] px-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100/70 transition-colors cursor-pointer inline-flex items-center gap-1"
                              title="원래 시간대로 복구"
                              aria-label={`${student.name} 임시 이동 원복`}
                            >
                              <RotateCcw className="w-4 h-4" />
                              <span className="hidden md:inline text-xs font-bold">원복</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
};
