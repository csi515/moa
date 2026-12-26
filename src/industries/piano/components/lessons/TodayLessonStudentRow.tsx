import { memo, type DragEvent, type MouseEvent } from 'react';
import {
  ArrowRightLeft,
  CreditCard,
  Edit3,
  FileText,
  Ticket,
  XCircle,
} from 'lucide-react';
import { AttendanceBadge } from '@/shared/components/ui/AttendanceBadge';
import type { AttendanceRecord } from '@/capabilities/attendance/domain/types';
import type { ClassItem } from '@/types/classItem';
import type { LessonRecord } from '@/core/lessons/types';
import type { Student } from '@/types/customer';
import type { StudentUnpaidBadgeInfo } from '@/capabilities/billing/studentBillingStatusHelpers';

interface TodayLessonStudentRowProps {
  student: Student;
  cls: ClassItem;
  att: AttendanceRecord | undefined;
  lesson: LessonRecord | undefined;
  unpaidBadge: StudentUnpaidBadgeInfo | null | undefined;
  makeupToken: { daysRemaining: number } | null | undefined;
  isStudentSwapTarget: boolean;
  onDragStart: (e: DragEvent<HTMLLIElement>, student: Student, cls: ClassItem) => void;
  onDragOverStudent: (e: DragEvent<HTMLLIElement>, studentId: string) => void;
  onDragLeaveStudent: (studentId: string) => void;
  onDropOnStudentCard: (
    e: DragEvent<HTMLLIElement>,
    targetStudent: Student,
    targetClass: ClassItem
  ) => void;
  onOpenSession: (target: { student: Student; classItem: ClassItem }) => void;
  onQuickStatus: (
    e: MouseEvent,
    student: Student,
    classItem: ClassItem,
    status: 'present' | 'absent'
  ) => void;
  onOpenBilling?: (student: Student) => void;
  onQuickMoveRequest?: (student: Student, fromClass: ClassItem) => void;
  onOpenIssueMakeupToken?: (student: Student, date: string) => void;
}

export const TodayLessonStudentRow = memo(function TodayLessonStudentRow({
  student,
  cls,
  att,
  lesson,
  unpaidBadge,
  makeupToken,
  isStudentSwapTarget,
  onDragStart,
  onDragOverStudent,
  onDragLeaveStudent,
  onDropOnStudentCard,
  onOpenSession,
  onQuickStatus,
  onOpenBilling,
  onQuickMoveRequest,
  onOpenIssueMakeupToken,
}: TodayLessonStudentRowProps) {
  const done = !!att;

  return (
    <li
      draggable={true}
      onDragStart={(e) => onDragStart(e, student, cls)}
      onDragOver={(e) => onDragOverStudent(e, student.id)}
      onDragLeave={() => onDragLeaveStudent(student.id)}
      onDrop={(e) => onDropOnStudentCard(e, student, cls)}
      className={`transition-colors ${
        isStudentSwapTarget
          ? 'bg-slate-100/70 ring-2 ring-slate-900 ring-inset'
          : 'hover:bg-slate-50/50'
      }`}
    >
      <div className="flex items-stretch gap-1 px-2 sm:px-3 py-2 min-h-[60px]">
        <div
          role="button"
          tabIndex={0}
          onClick={() => onOpenSession({ student, classItem: cls })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenSession({ student, classItem: cls });
            }
          }}
          className="flex-1 text-left flex items-center gap-2.5 min-w-0 hover:bg-slate-50/50 active:bg-slate-50 rounded-xl px-1.5 py-1 transition-colors cursor-pointer"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="font-bold text-slate-900 truncate">{student.name}</p>
              {done && att && <AttendanceBadge status={att.status} size="sm" />}
              {unpaidBadge && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenBilling?.(student);
                  }}
                  className="inline-flex items-center gap-0.5 px-2 min-h-[28px] rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer shrink-0"
                  title={`${unpaidBadge.tooltip} (클릭하여 수납 관리)`}
                >
                  <CreditCard className="w-3 h-3 text-amber-600" />
                  <span>{unpaidBadge.label}</span>
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {lesson?.songTitle
                ? `🎵 ${lesson.songTitle}`
                : done
                  ? '노트 미작성 · 클릭하여 기록'
                  : '미처리 · 원탭 출석 또는 클릭'}
            </p>
          </div>
        </div>

        {!done ? (
          <div className="flex items-center gap-1 shrink-0 pr-1">
            <button
              type="button"
              onClick={(e) => onQuickStatus(e, student, cls, 'present')}
              className="min-h-[44px] min-w-[50px] px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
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
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickMoveRequest?.(student, cls);
              }}
              className="min-h-[44px] px-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-50 border border-slate-200 hover:border-slate-200 transition-colors cursor-pointer inline-flex items-center gap-1"
              title="오늘만 다른 시간대로 임시 변경"
              aria-label={`${student.name} 오늘만 시간 임시 변경`}
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span className="hidden md:inline text-xs font-bold">임시 변경</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1 shrink-0 pr-1">
            {att?.status === 'absent' &&
              (makeupToken ? (
                <span
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-bold bg-slate-50 text-slate-700 border border-slate-200 shrink-0"
                  title={`보강권 발급 완료 (D-${makeupToken.daysRemaining}일 남음)`}
                >
                  <Ticket className="w-3.5 h-3.5 text-slate-800" />
                  <span>보강 D-{makeupToken.daysRemaining}</span>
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
              ))}
            <button
              type="button"
              onClick={() => onOpenSession({ student, classItem: cls })}
              className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                lesson?.songTitle
                  ? 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
              aria-label={`${student.name} 수업 노트`}
            >
              {lesson?.songTitle ? (
                <>
                  <Edit3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">노트 수정</span>
                </>
              ) : (
                <>
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span className="hidden sm:inline">노트 작성</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickMoveRequest?.(student, cls);
              }}
              className="min-h-[44px] px-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-50 border border-slate-200 hover:border-slate-200 transition-colors cursor-pointer inline-flex items-center gap-1"
              title="오늘만 다른 시간대로 임시 변경 (출결/기록 동시 이관)"
              aria-label={`${student.name} 오늘만 시간 임시 변경`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </li>
  );
});
