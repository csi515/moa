import type { FC } from 'react';
import { GraduationCap, Plus, Search, X } from 'lucide-react';
import { Input } from '@/shared/components/ui';

export type TeacherStatusFilter = 'all' | 'active' | 'inactive';

interface TeacherFilterToolbarProps {
  staffLabel: string;
  statusFilter: TeacherStatusFilter;
  searchTerm: string;
  counts: { all: number; active: number; inactive: number };
  filteredCount: number;
  onStatusFilterChange: (next: TeacherStatusFilter) => void;
  onSearchTermChange: (next: string) => void;
}

export const TeacherFilterToolbar: FC<TeacherFilterToolbarProps> = ({
  staffLabel,
  statusFilter,
  searchTerm,
  counts,
  filteredCount,
  onStatusFilterChange,
  onSearchTermChange,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-2.5 sm:p-3 rounded-lg border border-slate-200 shadow-2xs">
    <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-lg">
      <button
        type="button"
        onClick={() => onStatusFilterChange('all')}
        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition min-h-[44px] cursor-pointer ${
          statusFilter === 'all'
            ? 'bg-white text-slate-900 shadow-2xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        전체 {counts.all}
      </button>
      <button
        type="button"
        onClick={() => onStatusFilterChange('active')}
        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition min-h-[44px] cursor-pointer ${
          statusFilter === 'active'
            ? 'bg-white text-slate-900 shadow-2xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        재직 {counts.active}
      </button>
      <button
        type="button"
        onClick={() => onStatusFilterChange('inactive')}
        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition min-h-[44px] cursor-pointer ${
          statusFilter === 'inactive'
            ? 'bg-white text-slate-900 shadow-2xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        휴직 {counts.inactive}
      </button>
    </div>

    <div className="flex items-center gap-2.5">
      <div className="relative w-full sm:w-64">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
        <Input
          type="text"
          placeholder={`${staffLabel} 이름·연락처·전공 검색...`}
          value={searchTerm}
          onChange={(e) => onSearchTermChange(e.target.value)}
          className="w-full pl-9 pr-11 text-xs min-h-[44px]"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => onSearchTermChange('')}
            aria-label="검색어 지우기"
            className="absolute right-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      <span className="text-xs text-slate-400 shrink-0 hidden md:inline">
        표시: <strong className="text-slate-700">{filteredCount}</strong>명
      </span>
    </div>
  </div>
);

interface TeacherEmptyStateProps {
  staffLabel: string;
  hasAnyTeachers: boolean;
  onCreate: () => void;
  onResetFilters: () => void;
}

export const TeacherEmptyState: FC<TeacherEmptyStateProps> = ({
  staffLabel,
  hasAnyTeachers,
  onCreate,
  onResetFilters,
}) => (
  <div className="bg-white rounded-lg border border-slate-200 p-12 text-center shadow-2xs">
    <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
      <GraduationCap className="w-6 h-6" />
    </div>
    {!hasAnyTeachers ? (
      <>
        <h3 className="text-base font-bold text-slate-900 mb-1">
          아직 등록된 {staffLabel}이(가) 없습니다
        </h3>
        <p className="text-xs text-slate-500 mb-5 max-w-sm mx-auto">
          {staffLabel}을(를) 등록하면 수업 배정과 담당 학생 관리, 출결 및 정산 업무를 바로 시작할 수 있습니다.
        </p>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          첫 {staffLabel} 등록하기
        </button>
      </>
    ) : (
      <>
        <h3 className="text-sm font-bold text-slate-900 mb-1">
          검색 조건과 일치하는 {staffLabel}이(가) 없습니다
        </h3>
        <p className="text-xs text-slate-500 mb-3">
          검색어를 확인하거나 필터 조건을 초기화해 보세요.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="text-xs text-slate-700 hover:text-slate-900 underline font-semibold"
        >
          필터 초기화
        </button>
      </>
    )}
  </div>
);
