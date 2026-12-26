import type { FC } from 'react';

interface TeacherChipItem {
  id: string;
  name: string;
}

interface PianoTimetableTeacherChipsProps {
  teachers: TeacherChipItem[];
  teacherFilter: string;
  selectedStaffIds: string[];
  collapseEmptySlots: boolean;
  onSelectAll: () => void;
  onSelectTeacher: (teacherId: string) => void;
  onToggleCollapseEmptySlots: () => void;
}

const CHIP_COLORS = [
  'border-blue-200 bg-blue-50 text-blue-800',
  'border-emerald-200 bg-emerald-50 text-emerald-800',
  'border-slate-300 bg-slate-100 text-slate-800',
  'border-amber-200 bg-amber-50 text-amber-800',
];

export const PianoTimetableTeacherChips: FC<PianoTimetableTeacherChipsProps> = ({
  teachers,
  teacherFilter,
  selectedStaffIds,
  collapseEmptySlots,
  onSelectAll,
  onSelectTeacher,
  onToggleCollapseEmptySlots,
}) => {
  return (
    <div className="bg-white p-2 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-wrap items-center gap-2 min-w-0">
      <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onSelectAll}
          className={`px-2.5 py-1.5 min-h-[44px] rounded-lg text-[11px] font-bold shrink-0 border ${
            teacherFilter === 'ALL' && selectedStaffIds.length === 0
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'bg-slate-50 text-slate-600 border-slate-200'
          }`}
        >
          ☑ 전체
        </button>
        {teachers.map((tItem, idx) => {
          const active =
            teacherFilter === tItem.id || selectedStaffIds.includes(tItem.id);
          const color = CHIP_COLORS[idx % CHIP_COLORS.length];
          return (
            <button
              key={tItem.id}
              type="button"
              onClick={() => onSelectTeacher(tItem.id)}
              className={`px-2.5 py-1.5 min-h-[44px] rounded-lg text-[11px] font-bold shrink-0 border ${
                active
                  ? `${color} ring-1 ring-slate-300`
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              ☑ {tItem.name}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onToggleCollapseEmptySlots}
        className="px-2.5 py-1.5 min-h-[44px] rounded-lg text-[11px] font-bold shrink-0 border border-slate-200 bg-slate-50 text-slate-700"
      >
        {collapseEmptySlots ? '빈 시간 펼치기' : '빈 시간 접기'}
      </button>
    </div>
  );
};
