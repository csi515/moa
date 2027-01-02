import React from 'react';
import { Eye, UserCheck, Users } from 'lucide-react';
import { Button } from '@/shared/components';
import type { ScheduleViewMode } from '@/core/schedules/domain/scheduleVisibilityEngine';

interface InstructorLite {
  id: string;
  name: string;
  roleTitle?: string;
}

interface BookingScopeFilterProps {
  variant: 'bar' | 'sidebar';
  mode: ScheduleViewMode;
  selectedStaffIds: string[];
  instructors: InstructorLite[];
  onModeChange: (mode: ScheduleViewMode) => void;
  onToggleStaff: (staffId: string) => void;
  onSetSelectedStaffIds: (ids: string[]) => void;
}

export const BookingScopeFilter: React.FC<BookingScopeFilterProps> = ({
  variant,
  mode,
  selectedStaffIds,
  instructors,
  onModeChange,
  onToggleStaff,
  onSetSelectedStaffIds,
}) => {
  if (variant === 'sidebar') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-blue-600" />
            동료 스케줄 필터
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          <Button
            type="button"
            variant={mode === 'my_only' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onModeChange('my_only')}
            leftIcon={<UserCheck className="w-3.5 h-3.5 shrink-0" />}
            className="justify-start"
          >
            내 일정만 보기
          </Button>
          <Button
            type="button"
            variant={mode === 'all' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onModeChange('all')}
            leftIcon={<Eye className="w-3.5 h-3.5 shrink-0" />}
            className={
              mode === 'all'
                ? 'justify-start bg-blue-600 border-blue-600 hover:bg-blue-700'
                : 'justify-start'
            }
          >
            전체 동료 함께 보기
          </Button>
          <Button
            type="button"
            variant={mode === 'custom_staff' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onModeChange('custom_staff')}
            className="justify-between"
          >
            <span className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5 shrink-0" />
              직원 다중 선택
            </span>
            {selectedStaffIds.length > 0 && (
              <span className="text-[10px] opacity-80">{selectedStaffIds.length}명</span>
            )}
          </Button>
        </div>
        {mode === 'custom_staff' && (
          <div className="pt-2 border-t border-slate-100 space-y-1 max-h-48 overflow-y-auto">
            {instructors.map((inst) => {
              const isSelected = selectedStaffIds.includes(inst.id);
              return (
                <Button
                  key={inst.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onToggleStaff(inst.id)}
                  className={`w-full justify-start ${
                    isSelected
                      ? 'bg-blue-50 text-blue-900 border-blue-200'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isSelected ? 'bg-blue-600' : 'bg-slate-300'
                    }`}
                  />
                  <span className="truncate flex-1 text-left">{inst.name}</span>
                  {inst.roleTitle && (
                    <span className="text-[10px] text-slate-400 shrink-0">{inst.roleTitle}</span>
                  )}
                </Button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 shadow-2xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-slate-50 text-slate-800 flex items-center justify-center font-bold">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-800">동료 스케줄 조회 범위</span>
            <span className="text-[11px] text-slate-400 ml-1.5 hidden sm:inline">
              (공개 일정 및 바쁨 상태 자동 동기화)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl flex-wrap">
          <Button
            type="button"
            variant={mode === 'my_only' ? 'outline' : 'ghost'}
            size="sm"
            onClick={() => onModeChange('my_only')}
            leftIcon={<UserCheck className="w-3.5 h-3.5" />}
            className={
              mode === 'my_only' ? 'bg-white text-slate-700 shadow-2xs border-transparent' : ''
            }
          >
            내 일정만 보기
          </Button>
          <Button
            type="button"
            variant={mode === 'all' ? 'outline' : 'ghost'}
            size="sm"
            onClick={() => onModeChange('all')}
            leftIcon={<Eye className="w-3.5 h-3.5" />}
            className={
              mode === 'all' ? 'bg-white text-slate-700 shadow-2xs border-transparent' : ''
            }
          >
            전체 동료 일정 함께 보기
          </Button>
          <Button
            type="button"
            variant={mode === 'custom_staff' ? 'outline' : 'ghost'}
            size="sm"
            onClick={() => onModeChange('custom_staff')}
            leftIcon={<Users className="w-3.5 h-3.5" />}
            className={
              mode === 'custom_staff'
                ? 'bg-white text-slate-700 shadow-2xs border-transparent'
                : ''
            }
          >
            직원 다중 선택
            {selectedStaffIds.length > 0 && ` (${selectedStaffIds.length}명)`}
          </Button>
        </div>
      </div>

      {mode === 'custom_staff' && (
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">표시할 직원:</span>
          {instructors.map((inst) => {
            const isSelected = selectedStaffIds.includes(inst.id);
            return (
              <Button
                key={inst.id}
                type="button"
                variant={isSelected ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onToggleStaff(inst.id)}
              >
                <span
                  className={`w-2 h-2 rounded-full ${isSelected ? 'bg-white' : 'bg-slate-400'}`}
                />
                <span>{inst.name}</span>
                {inst.roleTitle && (
                  <span
                    className={`text-[10px] ${
                      isSelected ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    ({inst.roleTitle})
                  </span>
                )}
              </Button>
            );
          })}
          {instructors.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                if (selectedStaffIds.length === instructors.length) {
                  onSetSelectedStaffIds([]);
                } else {
                  onSetSelectedStaffIds(instructors.map((i) => i.id));
                }
              }}
              className="text-slate-800 hover:underline font-bold ml-1.5"
            >
              {selectedStaffIds.length === instructors.length ? '전체 해제' : '전체 선택'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
