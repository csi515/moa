import React from 'react';
import { Select } from '@/shared/components/ui';
import type {
  OnboardingOperatingHours,
  OnboardingStudentDraft,
  OnboardingTimetablePlacement,
} from '../directorOnboardingHelpers';
import type { AcademyRoom } from '@/core/organizations/settingsTypes';

interface WizardStep5TimetableProps {
  hours: OnboardingOperatingHours;
  rooms: AcademyRoom[];
  student: OnboardingStudentDraft;
  placement: OnboardingTimetablePlacement;
  setPlacement: React.Dispatch<React.SetStateAction<OnboardingTimetablePlacement>>;
  timeSlots: string[];
}

export const WizardStep5Timetable: React.FC<WizardStep5TimetableProps> = ({
  hours,
  rooms,
  student,
  placement,
  setPlacement,
  timeSlots,
}) => {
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
          5단계: 방금 등록한 원생을 정기 시간표에 배치해 보세요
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
                aria-pressed={isSelected}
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
                <span className="text-xs font-bold text-slate-800 shrink-0">{day}요일</span>
                <div className="w-28">
                  <Select
                    selectSize="sm"
                    value={dayTime}
                    onChange={(e) => {
                      const nextTime = e.target.value;
                      setPlacement((prev) => ({
                        ...prev,
                        startTime: day === selectedDays[0] ? nextTime : prev.startTime,
                        dayTimes: { ...(prev.dayTimes || {}), [day]: nextTime },
                      }));
                    }}
                    aria-label={`${day}요일 레슨 시작 시간`}
                  >
                    {timeSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </Select>
                </div>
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
        <Select
          selectSize="md"
          value={targetRoom}
          onChange={(e) => setPlacement((prev) => ({ ...prev, room: e.target.value }))}
          aria-label="배정 강의실"
        >
          {rooms.map((r) => (
            <option key={r.id} value={r.name}>
              {r.name}
            </option>
          ))}
        </Select>
      </div>

      {/* 배정 미리보기 카드 */}
      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold text-blue-600">배정 예정 정규 수업</span>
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
};
