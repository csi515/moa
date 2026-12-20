import React, { useCallback, useMemo, useState } from 'react';
import { ArrowRightLeft, CalendarPlus, RotateCcw, Trash2, UserPlus } from 'lucide-react';
import { WorkplaceCalendarView, type CalendarEventTypeOption } from '@/capabilities/scheduling/calendar';
import type { CalendarStaffMember } from '@/capabilities/scheduling/calendar/calendarMembersService';
import {
  deleteTemporaryMove,
  loadLessonSkips,
  loadTemporaryMoves,
  resolveWeekDateForDay,
  saveLessonSkip,
} from '@/capabilities/scheduling';
import type { DayOfWeek } from '@/core/staff/workWindow';
import type { Teacher } from '@/types/teacher';
import { useTerminology } from '@/core/terminology';
import { useStaffScope } from '@/hooks';
import { useApp } from '@/context/AppContext';
import {
  Button,
  Modal,
  formatDateIso,
  type CalendarEventItem,
  type CalendarSlotTarget,
} from '@/shared/components';
import { PianoTimetableStudentPicker } from '../schedule/PianoTimetableStudentPicker';
import { StudentTimetableMoveModal } from '../schedule/StudentTimetableMoveModal';
import {
  getPlacementsForSlot,
  resolveTimetableSlots,
  slotEndTime,
  type SlotPlacement,
} from '../schedule/pianoTimetablePlacement';
import { usePianoLessonTimetable } from '../schedule/usePianoLessonTimetable';
import { visibleStaffCalendarEvents } from './visibleStaffCalendarEvents';

const PIANO_EVENT_TYPE_OPTIONS: CalendarEventTypeOption[] = [
  { value: 'concert', label: '정기 연주회' },
  { value: 'competition', label: '콩쿠르 출전' },
  { value: 'special_lesson', label: '특강/골든벨' },
  { value: 'tuning', label: '피아노 조율' },
  { value: 'vacation', label: '방학/휴원' },
  { value: 'personal', label: '개인 일정' },
  { value: 'other', label: '기타' },
];

type PianoLessonExtra =
  | {
      kind: 'lesson';
      placement: SlotPlacement;
      day: DayOfWeek;
      dateIso: string;
      startTime: string;
    }
  | {
      kind: 'temp_move';
      tempMoveId: string;
      studentName: string;
      originalDay: DayOfWeek;
      originalStartTime: string;
      targetDay: DayOfWeek;
      targetStartTime: string;
    };

const JS_DAY_TO_KR: Record<number, DayOfWeek> = {
  0: '일',
  1: '월',
  2: '화',
  3: '수',
  4: '목',
  5: '금',
  6: '토',
};

function diffMinutes(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  return Math.max(30, (eh || 0) * 60 + (em || 0) - ((sh || 0) * 60 + (sm || 0)));
}

export const AcademyCalendarView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { showToast } = useApp();
  const { t } = useTerminology();
  const customerWord = t('customer.singular', '원생');
  const { scopeRecitalEvents } = useStaffScope();

  const [tempMovesVersion, setTempMovesVersion] = useState(0);
  const [skipsVersion, setSkipsVersion] = useState(0);
  const [moveTargetPlacement, setMoveTargetPlacement] = useState<SlotPlacement | null>(null);
  const [moveTargetDay, setMoveTargetDay] = useState<DayOfWeek | undefined>(undefined);
  const [removeScopeTarget, setRemoveScopeTarget] = useState<{
    placement: SlotPlacement;
    day: DayOfWeek;
    dateIso: string;
    startTime: string;
  } | null>(null);
  const [slotChoiceState, setSlotChoiceState] = useState<{
    day: DayOfWeek;
    startTime: string;
    endTime?: string;
    durationMinutes?: number;
    openDefaultEventModal: () => void;
  } | null>(null);
  const [pickerRangeMeta, setPickerRangeMeta] = useState<{
    endTime?: string;
    durationMinutes?: number;
  } | null>(null);

  const [staffFilterState, setStaffFilterState] = useState<{
    isAll: boolean;
    selectedIds: string[];
    members: CalendarStaffMember[];
  }>({ isAll: true, selectedIds: [], members: [] });

  const handleStaffFilterChange = useCallback(
    (ctx: { isAll: boolean; selectedIds: string[]; members: CalendarStaffMember[] }) => {
      setStaffFilterState((prev) => {
        if (
          prev.isAll === ctx.isAll &&
          prev.selectedIds.join(',') === ctx.selectedIds.join(',') &&
          prev.members.length === ctx.members.length
        ) {
          return prev;
        }
        return ctx;
      });
    },
    []
  );

  const {
    roomFilter,
    setRoomFilter,
    teachers,
    students,
    visibleClasses,
    rooms,
    pickerSlot,
    setPickerSlot,
    pickerQuery,
    setPickerQuery,
    pickerExcludeIds,
    placeStudent,
    placeStudentWithRecurrence,
    confirmLessonMove,
    removePlacementNow,
    openPickerForSlot,
  } = usePianoLessonTimetable();

  const typedTeachers = teachers as Teacher[];

  const extraStaffMembers = useMemo<CalendarStaffMember[]>(() => {
    return typedTeachers
      .filter((item) => item.status === 'active')
      .map((item) => ({
        userId: item.userId ? String(item.userId) : `teacher:${item.id}`,
        name: String(item.name || ''),
        role: item.roleTitle || '강사',
        color: item.color || '#4f46e5',
      }));
  }, [typedTeachers]);

  const teacherById = useMemo(
    () => new Map<string, Teacher>(typedTeachers.map((item) => [item.id, item])),
    [typedTeachers]
  );

  const teacherNameById = useMemo(
    () => new Map<string, string>(typedTeachers.map((item) => [item.id, String(item.name || '')])),
    [typedTeachers]
  );

  const filteredClasses = useMemo(() => {
    const selectedSet = new Set(staffFilterState.selectedIds);
    const selectedNames = new Set(
      staffFilterState.members
        .filter((m) => selectedSet.has(m.userId))
        .map((m) => m.name.trim())
        .filter(Boolean)
    );

    return visibleClasses.filter((cls) => {
      if (roomFilter !== 'ALL' && (cls.room || '') !== roomFilter) return false;
      if (!staffFilterState.isAll) {
        if (selectedSet.size === 0) return false;
        const teacherObj = cls.teacherId ? teacherById.get(cls.teacherId) : undefined;
        const matchedByUserId = Boolean(teacherObj?.userId && selectedSet.has(teacherObj.userId));
        const matchedByTeacherId = Boolean(cls.teacherId && selectedSet.has(`teacher:${cls.teacherId}`));
        const resolvedName = (teacherObj?.name || cls.teacherName || '').trim();
        const matchedByName = Boolean(resolvedName && selectedNames.has(resolvedName));
        if (!matchedByUserId && !matchedByTeacherId && !matchedByName) return false;
      }
      return true;
    });
  }, [visibleClasses, roomFilter, staffFilterState, teacherById]);

  const slots = useMemo(() => resolveTimetableSlots(filteredClasses), [filteredClasses]);
  const allTempMoves = useMemo(() => loadTemporaryMoves(), [tempMovesVersion, students, filteredClasses]);
  const lessonSkipSet = useMemo(() => {
    const skips = loadLessonSkips();
    return new Set(skips.map((s) => `${s.studentId}::${s.classId}::${s.date}::${s.startTime}`));
  }, [skipsVersion, students, filteredClasses]);

  const buildExtraLessonEvents = useCallback(
    ({ currentYear, currentMonth }: { currentDate: Date; currentYear: number; currentMonth: number }) => {
      const items: CalendarEventItem<PianoLessonExtra>[] = [];
      const rangeStart = new Date(currentYear, currentMonth - 1, 1);
      rangeStart.setDate(rangeStart.getDate() - 7);
      const rangeEnd = new Date(currentYear, currentMonth, 0);
      rangeEnd.setDate(rangeEnd.getDate() + 7);

      const rangeStartIso = formatDateIso(rangeStart);
      const rangeEndIso = formatDateIso(rangeEnd);

      const hiddenOriginals = new Set(
        allTempMoves.map((m) => `${m.studentId}::${m.originalDay}::${m.originalStartTime}`)
      );

      for (let cursor = new Date(rangeStart); cursor <= rangeEnd; cursor.setDate(cursor.getDate() + 1)) {
        const dateIso = formatDateIso(cursor);
        const day = JS_DAY_TO_KR[cursor.getDay()];

        for (const slot of slots) {
          const placements = getPlacementsForSlot(students, filteredClasses, day, slot);
          for (const p of placements) {
            if (lessonSkipSet.has(`${p.student.id}::${p.classItem.id}::${dateIso}::${slot}`)) {
              continue;
            }
            if (hiddenOriginals.has(`${p.student.id}::${day}::${slot}`)) {
              // 원래 주간 범위 내 임시 이동이 있는 경우에만 해당 주 숨김
              const matchedMove = allTempMoves.find(
                (m) =>
                  m.studentId === p.student.id &&
                  m.originalDay === day &&
                  m.originalStartTime === slot
              );
              if (
                matchedMove &&
                matchedMove.targetDate &&
                dateIso >= rangeStartIso &&
                dateIso <= rangeEndIso
              ) {
                const origDate = resolveWeekDateForDay(day);
                if (origDate === dateIso) continue;
              }
            }

            const teacherName =
              (p.classItem.teacherId && teacherNameById.get(p.classItem.teacherId)) ||
              p.classItem.teacherName ||
              p.classItem.name;
            const roomSuffix =
              p.classItem.room && p.classItem.room !== '연습실' && p.classItem.room !== '미지정'
                ? ` · ${p.classItem.room}`
                : '';

            items.push({
              id: `lesson-${dateIso}-${slot}-${p.classItem.id}-${p.student.id}`,
              title: p.student.name,
              subtitle: `${teacherName}${roomSuffix}`,
              date: dateIso,
              startTime: slot,
              endTime: p.classItem.endTime || slotEndTime(slot),
              isAllDay: false,
              staffName: teacherName,
              customHexColor: p.classItem.color || '#4f46e5',
              badgeText: '레슨',
              isDraggable: false,
              isResizable: false,
              raw: {
                kind: 'lesson',
                placement: p,
                day,
                dateIso,
                startTime: slot,
              },
            });
          }
        }
      }

      for (const m of allTempMoves) {
        const targetDate = m.targetDate || resolveWeekDateForDay(m.targetDay);
        if (targetDate < rangeStartIso || targetDate > rangeEndIso) continue;
        items.push({
          id: `temp-move-${m.id}`,
          title: `${m.studentName} (임시 보강)`,
          subtitle: `원래 ${m.originalDay} ${m.originalStartTime}`,
          date: targetDate,
          startTime: m.targetStartTime,
          endTime: slotEndTime(m.targetStartTime, 50),
          isAllDay: false,
          customHexColor: '#d97706',
          badgeText: '보강',
          isDraggable: false,
          isResizable: false,
          raw: {
            kind: 'temp_move',
            tempMoveId: m.id,
            studentName: m.studentName,
            originalDay: m.originalDay,
            originalStartTime: m.originalStartTime,
            targetDay: m.targetDay,
            targetStartTime: m.targetStartTime,
          },
        });
      }

      return items;
    },
    [allTempMoves, lessonSkipSet, slots, students, filteredClasses, teacherNameById]
  );

  const handleConfirmMoveFromModal = async ({
    placement,
    targetDay,
    targetStartTime,
    isTemporary,
  }: {
    placement: SlotPlacement;
    targetDay: DayOfWeek;
    targetStartTime: string;
    isTemporary?: boolean;
  }) => {
    await confirmLessonMove({
      placement,
      targetDay,
      targetStartTime,
      isTemporary,
      originalDayOverride: moveTargetDay,
      customerLabel: customerWord,
      onTemporaryMoved: () => {
        setTempMovesVersion((v) => v + 1);
        setMoveTargetDay(undefined);
      },
    });
  };

  const openChoiceForDate = useCallback(
    (
      dateIso: string,
      startTime: string,
      endTime: string | undefined,
      openDefaultEventModal: () => void
    ) => {
      const [y, m, d] = dateIso.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      const day = JS_DAY_TO_KR[dt.getDay()];
      setSlotChoiceState({
        day,
        startTime,
        endTime,
        durationMinutes: endTime ? diffMinutes(startTime, endTime) : undefined,
        openDefaultEventModal,
      });
    },
    []
  );

  const handleSlotClickOverride = useCallback(
    (slot: CalendarSlotTarget, defaultOpenEventModal: () => void) => {
      if (!slot.startTime) {
        defaultOpenEventModal();
        return;
      }
      openChoiceForDate(slot.date, slot.startTime, undefined, defaultOpenEventModal);
    },
    [openChoiceForDate]
  );

  const handleRangeSelectOverride = useCallback(
    (
      range: { startDate: string; startTime?: string; endTime?: string },
      defaultOpenEventModal: () => void
    ) => {
      if (!range.startTime || !range.endTime) {
        defaultOpenEventModal();
        return;
      }
      openChoiceForDate(range.startDate, range.startTime, range.endTime, defaultOpenEventModal);
    },
    [openChoiceForDate]
  );
  return (
    <div className="max-w-7xl mx-auto w-full">
      <WorkplaceCalendarView
        embedded={embedded}
        availableViews={['month', 'week', 'day']}
        defaultView="week"
        defaultSidebarOpen={true}
        hideSearchFilter={true}
        hideVisibilityFilter={true}
        extraStaffMembers={extraStaffMembers}
        onStaffFilterChange={handleStaffFilterChange}
        eventTypeOptions={PIANO_EVENT_TYPE_OPTIONS}
        defaultEventType="concert"
        enableParticipationFee={true}
        participationFeeHint="설정에서 「월 청구에 교재·연주회비 합산」을 켠 경우, 참가 원생 월회비에 포함됩니다."
        filterVisibleEvents={(events, custs, scoped) =>
          visibleStaffCalendarEvents(events, custs, scoped, scopeRecitalEvents)
        }
        extraEvents={buildExtraLessonEvents}
        onSlotClickOverride={handleSlotClickOverride}
        onRangeSelectOverride={handleRangeSelectOverride}
        headerControlsExtra={
          rooms.length > 0 ? (
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="h-9 px-2.5 py-0 leading-9 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-slate-400"
              aria-label="강의실 필터"
            >
              <option value="ALL">전체 강의실</option>
              {rooms.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          ) : undefined
        }
        renderExtraPopover={(calEv, close) => {
          const extra = calEv.raw as PianoLessonExtra;
          if (extra.kind === 'temp_move') {
            return (
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => {
                    deleteTemporaryMove(extra.tempMoveId);
                    setTempMovesVersion((v) => v + 1);
                    showToast(
                      `${extra.studentName} ${customerWord} 임시 이동을 원래 시간표로 복구했습니다.`,
                      'info'
                    );
                    close();
                  }}
                >
                  원래 시간표로 복구
                </Button>
              </div>
            );
          }

          if (!extra.placement.editable) {
            return (
              <p className="text-xs text-slate-500">
                정규 반 수업입니다. 반 관리에서 일정을 변경할 수 있습니다.
              </p>
            );
          }

          return (
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                onClick={() => {
                  setMoveTargetDay(extra.day);
                  setMoveTargetPlacement(extra.placement);
                  close();
                }}
              >
                시간 이동 / 임시 보강
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => {
                  setRemoveScopeTarget({
                    placement: extra.placement,
                    day: extra.day,
                    dateIso: extra.dateIso,
                    startTime: extra.startTime,
                  });
                  close();
                }}
              >
                배치 제거
              </Button>
            </div>
          );
        }}
      />

      {/* 빈 시간대 클릭 시 레슨 배정 vs 학원 일정 등록 선택 */}
      <Modal
        isOpen={Boolean(slotChoiceState)}
        onClose={() => setSlotChoiceState(null)}
        title={
          slotChoiceState
            ? slotChoiceState.endTime
              ? `${slotChoiceState.day}요일 ${slotChoiceState.startTime} ~ ${slotChoiceState.endTime} 일정 추가`
              : `${slotChoiceState.day}요일 ${slotChoiceState.startTime} 일정 추가`
            : '일정 추가'
        }
        maxWidth="sm"
      >
        <div className="p-4 sm:p-5 space-y-2.5">
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<UserPlus className="w-4 h-4" />}
            className="w-full justify-start"
            onClick={() => {
              if (!slotChoiceState) return;
              const { day, startTime, endTime, durationMinutes } = slotChoiceState;
              setSlotChoiceState(null);
              setPickerRangeMeta(durationMinutes ? { endTime, durationMinutes } : null);
              openPickerForSlot(
                day,
                startTime,
                undefined,
                roomFilter === 'ALL' ? undefined : roomFilter
              );
            }}
          >
            정규 레슨 배정 ({customerWord} 선택)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            leftIcon={<CalendarPlus className="w-4 h-4" />}
            className="w-full justify-start"
            onClick={() => {
              if (!slotChoiceState) return;
              const openEventModal = slotChoiceState.openDefaultEventModal;
              setSlotChoiceState(null);
              openEventModal();
            }}
          >
            학원 일정 · 행사 등록
          </Button>
        </div>
      </Modal>

      <PianoTimetableStudentPicker
        isOpen={!!pickerSlot}
        title={`${customerWord} 시간표 배치`}
        subtitle={
          pickerSlot
            ? pickerRangeMeta?.endTime
              ? `${pickerSlot.day}요일 ${pickerSlot.startTime} ~ ${pickerRangeMeta.endTime} (${pickerRangeMeta.durationMinutes}분) 배치`
              : `${pickerSlot.day}요일 ${pickerSlot.startTime} 배치`
            : undefined
        }
        students={students}
        teachers={teachers}
        rooms={rooms}
        defaultTeacherId={pickerSlot?.preferredTeacherId}
        defaultRoom={pickerSlot?.preferredRoom}
        searchQuery={pickerQuery}
        onSearchChange={setPickerQuery}
        excludeIds={pickerExcludeIds}
        initialDay={pickerSlot?.day}
        startTime={pickerSlot?.startTime}
        onClose={() => {
          setPickerSlot(null);
          setPickerRangeMeta(null);
        }}
        onConfirmRecurrence={(student, days, startTime, teacherId, room) => {
          if (!pickerSlot) return;
          placeStudentWithRecurrence(
            student,
            days,
            startTime,
            teacherId || pickerSlot.preferredTeacherId,
            room || pickerSlot.preferredRoom,
            pickerRangeMeta?.durationMinutes
          );
          setPickerRangeMeta(null);
        }}
        onSelect={(student, teacherId, room) => {
          if (!pickerSlot) return;
          placeStudent(
            student,
            pickerSlot.day,
            pickerSlot.startTime,
            teacherId || pickerSlot.preferredTeacherId,
            room || pickerSlot.preferredRoom,
            pickerRangeMeta?.durationMinutes
          );
          setPickerRangeMeta(null);
        }}
      />

      <StudentTimetableMoveModal
        isOpen={Boolean(moveTargetPlacement)}
        placement={moveTargetPlacement}
        classes={visibleClasses}
        students={students}
        onClose={() => {
          setMoveTargetPlacement(null);
          setMoveTargetDay(undefined);
        }}
        onConfirmMove={handleConfirmMoveFromModal}
      />

      {/* 주기적 일정 배치 제거 범위 선택 모달 */}
      <Modal
        isOpen={Boolean(removeScopeTarget)}
        onClose={() => setRemoveScopeTarget(null)}
        title="주기적 일정 배치 제거"
        maxWidth="sm"
      >
        <div className="p-4 sm:p-5 space-y-3">
          {removeScopeTarget && (
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong className="text-slate-900">{removeScopeTarget.placement.student.name}</strong>{' '}
              {customerWord}의{' '}
              <strong className="text-slate-900">
                {removeScopeTarget.dateIso} ({removeScopeTarget.day}요일) {removeScopeTarget.startTime}
              </strong>{' '}
              일정을 어떻게 제거할까요?
              <br />
              <span className="text-[11px] text-slate-400">
                (기존 출결 기록은 변경되지 않습니다.)
              </span>
            </p>
          )}
          <div className="space-y-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="md"
              className="w-full justify-start"
              onClick={() => {
                if (!removeScopeTarget) return;
                saveLessonSkip({
                  studentId: removeScopeTarget.placement.student.id,
                  classId: removeScopeTarget.placement.classItem.id,
                  date: removeScopeTarget.dateIso,
                  startTime: removeScopeTarget.startTime,
                });
                setSkipsVersion((v) => v + 1);
                showToast(
                  `${removeScopeTarget.dateIso} 일정만 제거되었습니다. 다음 주부터는 기존 시간표대로 유지됩니다.`,
                  'info'
                );
                setRemoveScopeTarget(null);
              }}
            >
              이번 일정만 제거 ({removeScopeTarget?.dateIso})
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="md"
              className="w-full justify-start"
              onClick={() => {
                if (!removeScopeTarget) return;
                removePlacementNow(
                  removeScopeTarget.placement,
                  removeScopeTarget.day,
                  removeScopeTarget.startTime
                );
                setRemoveScopeTarget(null);
              }}
            >
              앞으로의 모든 일정 제거 (정규 시간표에서 해제)
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => setRemoveScopeTarget(null)}
            >
              취소
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
