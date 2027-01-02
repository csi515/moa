import React from 'react';
import { Search, X } from 'lucide-react';
import { Input, Select } from '@/shared/components/ui';

export type AdminKpiFilter = 'all' | 'active' | 'suspended' | 'overdue' | 'trial';

interface AdminTenantKpiAndFiltersProps {
  stats: {
    total: number;
    active: number;
    suspended: number;
    overdue: number;
    trial: number;
  };
  activeKpiKey: AdminKpiFilter | null;
  onSelectKpiCard: (key: AdminKpiFilter) => void;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  industryFilter: string;
  onIndustryFilterChange: (value: string) => void;
  availableIndustries: string[];
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  subscriptionFilter: string;
  onSubscriptionFilterChange: (value: string) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}

export const AdminTenantKpiAndFilters: React.FC<AdminTenantKpiAndFiltersProps> = ({
  stats,
  activeKpiKey,
  onSelectKpiCard,
  searchTerm,
  onSearchTermChange,
  industryFilter,
  onIndustryFilterChange,
  availableIndustries,
  statusFilter,
  onStatusFilterChange,
  subscriptionFilter,
  onSubscriptionFilterChange,
  hasActiveFilters,
  onResetFilters,
}) => {
  return (
    <>
      {/* 종합 지표 카드 (클릭 시 즉시 필터링) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => onSelectKpiCard('all')}
          aria-pressed={activeKpiKey === 'all'}
          className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all cursor-pointer ${
            activeKpiKey === 'all'
              ? 'border-white/70 ring-2 ring-white/30'
              : 'border-slate-700/80 hover:border-slate-500'
          }`}
        >
          <span className="text-xs font-bold text-slate-400 block mb-1">전체 사업장</span>
          <div className="text-2xl font-black text-white tabular-nums">{stats.total}개소</div>
        </button>

        <button
          type="button"
          onClick={() => onSelectKpiCard('active')}
          aria-pressed={activeKpiKey === 'active'}
          className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all cursor-pointer ${
            activeKpiKey === 'active'
              ? 'border-emerald-400 ring-2 ring-emerald-500/40'
              : 'border-emerald-500/25 hover:border-emerald-400/60'
          }`}
        >
          <span className="text-xs font-bold text-emerald-400 block mb-1">정상 운영 (Active)</span>
          <div className="text-2xl font-black text-emerald-300 tabular-nums">{stats.active}개소</div>
        </button>

        <button
          type="button"
          onClick={() => onSelectKpiCard('suspended')}
          aria-pressed={activeKpiKey === 'suspended'}
          className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all cursor-pointer ${
            activeKpiKey === 'suspended'
              ? 'border-rose-400 ring-2 ring-rose-500/40'
              : 'border-rose-500/25 hover:border-rose-400/60'
          }`}
        >
          <span className="text-xs font-bold text-rose-400 block mb-1">일시 정지 (Suspended)</span>
          <div className="text-2xl font-black text-rose-300 tabular-nums">{stats.suspended}개소</div>
        </button>

        <button
          type="button"
          onClick={() => onSelectKpiCard('overdue')}
          aria-pressed={activeKpiKey === 'overdue'}
          className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all cursor-pointer ${
            activeKpiKey === 'overdue'
              ? 'border-amber-400 ring-2 ring-amber-500/40'
              : 'border-amber-500/25 hover:border-amber-400/60'
          }`}
        >
          <span className="text-xs font-bold text-amber-400 block mb-1">구독 만료/연체</span>
          <div className="text-2xl font-black text-amber-300 tabular-nums">{stats.overdue}개소</div>
        </button>

        <button
          type="button"
          onClick={() => onSelectKpiCard('trial')}
          aria-pressed={activeKpiKey === 'trial'}
          className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all col-span-2 sm:col-span-1 cursor-pointer ${
            activeKpiKey === 'trial'
              ? 'border-blue-400 ring-2 ring-blue-500/40'
              : 'border-blue-500/25 hover:border-blue-400/60'
          }`}
        >
          <span className="text-xs font-bold text-blue-400 block mb-1">무료 체험 중</span>
          <div className="text-2xl font-black text-blue-300 tabular-nums">{stats.trial}개소</div>
        </button>
      </div>

      {/* 검색 및 필터 바 */}
      <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700/70 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex-1 min-w-0">
          <Input
            type="text"
            inputSize="md"
            value={searchTerm}
            onChange={(e) => onSearchTermChange(e.target.value)}
            onClear={() => onSearchTermChange('')}
            leftIcon={<Search className="w-4 h-4 text-slate-400" />}
            placeholder="사업장 상호명, 대표자 이메일, 공개코드 검색..."
            className="bg-slate-900 border-slate-600 text-slate-100 placeholder-slate-400 focus:border-blue-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-36">
            <Select
              aria-label="업종 필터"
              value={industryFilter}
              onChange={(e) => onIndustryFilterChange(e.target.value)}
              options={[
                { value: 'all', label: `전체 업종 (${availableIndustries.length})` },
                ...availableIndustries.map((ind) => ({ value: ind, label: ind })),
              ]}
            />
          </div>

          <div className="w-40">
            <Select
              aria-label="운영 상태 필터"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              options={[
                { value: 'all', label: '운영 상태 전체' },
                { value: 'active', label: '정상 운영 (Active)' },
                { value: 'suspended', label: '일시 정지 (Suspended)' },
              ]}
            />
          </div>

          <div className="w-36">
            <Select
              aria-label="구독 상태 필터"
              value={subscriptionFilter}
              onChange={(e) => onSubscriptionFilterChange(e.target.value)}
              options={[
                { value: 'all', label: '구독 상태 전체' },
                { value: 'Active', label: '정상 구독' },
                { value: 'Overdue', label: '만료/연체' },
                { value: 'Trial', label: '체험중' },
              ]}
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 min-h-[44px] px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              초기화
            </button>
          )}
        </div>
      </div>
    </>
  );
};
