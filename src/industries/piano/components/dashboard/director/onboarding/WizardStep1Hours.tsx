import React from 'react';
import { Select } from '@/shared/components/ui';
import type { OnboardingOperatingHours } from '../directorOnboardingHelpers';

interface WizardStep1HoursProps {
  hours: OnboardingOperatingHours;
  setHours: React.Dispatch<React.SetStateAction<OnboardingOperatingHours>>;
  startTimeOptions: string[];
  endTimeOptions: string[];
}

export const WizardStep1Hours: React.FC<WizardStep1HoursProps> = ({
  hours,
  setHours,
  startTimeOptions,
  endTimeOptions,
}) => {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-base font-bold text-slate-900 mb-1">
          1단계: 학원 레슨 운영 시간을 알려주세요
        </h3>
        <p className="text-[13px] text-slate-500">
          선택하신 요일과 시간대를 바탕으로 최적의 수업 시간표 틀을 자동 구성합니다.
        </p>
      </div>

      {/* 요일 선택 칩 */}
      <div>
        <label className="block text-[13px] font-bold text-slate-700 mb-2">
          레슨 운영 요일
        </label>
        <div className="flex gap-2 flex-wrap">
          {['월', '화', '수', '목', '금', '토', '일'].map((day) => {
            const isSelected = hours.operatingDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setHours((prev) => ({
                    ...prev,
                    operatingDays: isSelected
                      ? prev.operatingDays.filter((d) => d !== day)
                      : [...prev.operatingDays, day],
                  }));
                }}
                className={`w-11 h-11 rounded-[10px] font-bold text-sm cursor-pointer transition-colors ${
                  isSelected
                    ? 'border-2 border-slate-900 bg-slate-900 text-white'
                    : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      {/* 시간대 선택 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-bold text-slate-700 mb-1.5">
            첫 수업 시작 시간
          </label>
          <Select
            selectSize="md"
            value={hours.startTime}
            onChange={(e) => setHours((prev) => ({ ...prev, startTime: e.target.value }))}
            aria-label="첫 수업 시작 시간"
          >
            {startTimeOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="block text-[13px] font-bold text-slate-700 mb-1.5">
            마지막 수업 종료 시간
          </label>
          <Select
            selectSize="md"
            value={hours.endTime}
            onChange={(e) => setHours((prev) => ({ ...prev, endTime: e.target.value }))}
            aria-label="마지막 수업 종료 시간"
          >
            {endTimeOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* 1회 레슨 시간 */}
      <div>
        <label className="block text-[13px] font-bold text-slate-700 mb-2">
          1회 레슨 시간 (수업 + 피아노 연습)
        </label>
        <div className="flex gap-2.5">
          {[30, 40, 50, 60].map((mins) => {
            const isSelected = hours.lessonDurationMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setHours((prev) => ({ ...prev, lessonDurationMinutes: mins }))}
                className={`flex-1 py-2.5 px-2 rounded-lg font-bold text-[13px] cursor-pointer transition-colors ${
                  isSelected
                    ? 'border-2 border-blue-600 bg-blue-50 text-blue-700'
                    : 'border border-slate-300 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                {mins}분 수업
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
