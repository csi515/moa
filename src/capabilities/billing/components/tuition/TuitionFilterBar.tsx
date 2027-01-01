import React from 'react';
import { CreditCard, Search, Users } from 'lucide-react';
import { ViewMode } from './tuitionViewTypes';
import type { MonthlyTuitionWorkFilter } from '@/capabilities/billing/finance/monthlyTuitionStatus';
import { Button, Input, Select } from '@/shared/components/ui';

interface MonthOption {
  value: string;
  label: string;
}

interface TuitionFilterBarProps {
  customerLabel: string;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  selectedMonth: string;
  onSelectedMonthChange: (month: string) => void;
  monthOptions: MonthOption[];
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  combinedStatusFilter?: MonthlyTuitionWorkFilter;
  onCombinedStatusFilterChange?: (status: MonthlyTuitionWorkFilter) => void;
  combinedStatusCounts?: Record<MonthlyTuitionWorkFilter, number>;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  filteredInvoicesCount: number;
  studentsCount: number;
  unpaidCount?: number;
  isUnpaidActive?: boolean;
  onToggleUnpaidFilter?: () => void;
}

export const TuitionFilterBar: React.FC<TuitionFilterBarProps> = ({
  customerLabel,
  viewMode,
  onViewModeChange,
  selectedMonth,
  onSelectedMonthChange,
  monthOptions,
  statusFilter,
  onStatusFilterChange,
  combinedStatusFilter = 'all',
  onCombinedStatusFilterChange,
  combinedStatusCounts,
  searchQuery,
  onSearchQueryChange,
  filteredInvoicesCount,
  studentsCount,
}) => {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-2.5 sm:p-3 space-y-2.5 shadow-2xs">
      {/* 상단 줄 (Row 1): 뷰 전환 세그먼트 + 월 선택 + 검색 인풋 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-slate-100 pb-2.5">
        {/* 좌측: 뷰 전환 언더라인/세그먼트 컨트롤 */}
        <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-md shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onViewModeChange('combined')}
            leftIcon={<Users className="w-3.5 h-3.5 text-slate-500" />}
            className={`min-h-[44px] lg:min-h-0 lg:h-auto px-3 py-1.5 text-xs font-semibold rounded ${
              viewMode === 'combined'
                ? 'bg-white text-slate-900 shadow-2xs hover:bg-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-transparent'
            }`}
          >
            {customerLabel}별 수납
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onViewModeChange('invoices')}
            leftIcon={<CreditCard className="w-3.5 h-3.5 text-slate-500" />}
            className={`min-h-[44px] lg:min-h-0 lg:h-auto px-3 py-1.5 text-xs font-semibold rounded ${
              viewMode === 'invoices'
                ? 'bg-white text-slate-900 shadow-2xs hover:bg-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-transparent'
            }`}
          >
            청구서별 내역
          </Button>
        </div>

        {/* 우측: 월 선택 드롭다운 & 검색창 */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="w-28 sm:w-32 shrink-0">
            <Select
              selectSize="sm"
              value={selectedMonth}
              onChange={(e) => onSelectedMonthChange(e.target.value)}
              aria-label="청구 월 선택"
            >
              {monthOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex-1 min-w-0 sm:w-56 sm:flex-none">
            <Input
              type="text"
              inputSize="sm"
              leftIcon={<Search className="w-3.5 h-3.5 text-slate-400" />}
              placeholder={`${customerLabel} 이름 검색...`}
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              className="text-xs rounded-md"
            />
          </div>
        </div>
      </div>

      {/* 하단 줄 (Row 2): 상태 필터 세그먼트 + 건수 표시 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-0.5">
        {/* 좌측: 상태 필터 세그먼트 */}
        <div className="flex flex-wrap items-center gap-1.5">
          {viewMode === 'combined' ? (
            <>
              {[
                { id: 'all', label: '전체', count: combinedStatusCounts?.all ?? studentsCount },
                { id: 'paid', label: '납부완료', count: combinedStatusCounts?.paid ?? 0 },
                { id: 'unpaid', label: '미납', count: combinedStatusCounts?.unpaid ?? 0 },
                { id: 'no_invoice', label: '청구서 없음', count: combinedStatusCounts?.no_invoice ?? 0 },
              ].map((chip) => {
                const active = combinedStatusFilter === chip.id;
                return (
                  <Button
                    key={chip.id}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onCombinedStatusFilterChange?.(chip.id as MonthlyTuitionWorkFilter)}
                    className={`min-h-[44px] lg:min-h-0 lg:h-auto px-2.5 py-1 rounded-md text-xs font-semibold shrink-0 ${
                      active
                        ? 'bg-blue-50 text-blue-700 border border-blue-200/80 shadow-2xs hover:bg-blue-100/80 hover:text-blue-800'
                        : 'bg-slate-100/90 text-slate-600 border border-transparent hover:bg-slate-200/70 hover:text-slate-900'
                    }`}
                  >
                    {chip.label} <span className="tabular-nums font-normal opacity-80">{chip.count}</span>
                  </Button>
                );
              })}
            </>
          ) : (
            <>
              {[
                { id: 'ALL', label: '전체' },
                { id: 'paid', label: '납부완료' },
                { id: 'unpaid', label: '미납' },
                { id: 'partial', label: '일부납' },
                { id: 'overdue', label: '연체' },
              ].map((chip) => {
                const active = statusFilter === chip.id;
                return (
                  <Button
                    key={chip.id}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onStatusFilterChange(chip.id)}
                    className={`min-h-[44px] lg:min-h-0 lg:h-auto px-2.5 py-1 rounded-md text-xs font-semibold shrink-0 ${
                      active
                        ? 'bg-blue-50 text-blue-700 border border-blue-200/80 shadow-2xs hover:bg-blue-100/80 hover:text-blue-800'
                        : 'bg-slate-100/90 text-slate-600 border border-transparent hover:bg-slate-200/70 hover:text-slate-900'
                    }`}
                  >
                    {chip.label}
                  </Button>
                );
              })}
            </>
          )}
        </div>

        {/* 우측: 건수 요약 */}
        <div className="text-xs text-slate-500 font-medium shrink-0 self-end sm:self-auto">
          {viewMode === 'combined' ? (
            <>총 <strong className="text-slate-800 tabular-nums">{studentsCount}</strong>명</>
          ) : (
            <>총 <strong className="text-slate-800 tabular-nums">{filteredInvoicesCount}</strong>건</>
          )}
        </div>
      </div>
    </div>
  );
};
