import React from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  RotateCcw,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import type { AdminTenantSummary, SubscriptionPlan } from '@/services/admin/adminTenantService';
import { PageListSkeleton, Select } from '@/shared/components/ui';

interface AdminTenantsListSectionProps {
  loading: boolean;
  filteredTenants: AdminTenantSummary[];
  hasActiveFilters: boolean;
  mutatingTenantId: string | null;
  onResetFilters: () => void;
  renderActivityPill: (tenant: AdminTenantSummary) => React.ReactNode;
  onPlanChange: (tenant: AdminTenantSummary, plan: SubscriptionPlan) => void;
  onOpenTenantDetail: (tenant: AdminTenantSummary) => void;
  onImpersonate: (tenant: AdminTenantSummary) => void;
  onOpenAddons: (tenant: AdminTenantSummary) => void;
  onOpenPayment: (tenant: AdminTenantSummary) => void;
  onToggleStatus: (tenant: AdminTenantSummary) => void;
}

const PLAN_OPTIONS = [
  { value: 'Basic', label: 'Basic' },
  { value: 'Pro', label: 'Pro' },
  { value: 'Enterprise', label: 'Enterprise' },
  { value: 'Free Trial', label: 'Free Trial' },
];

export const AdminTenantsListSection: React.FC<AdminTenantsListSectionProps> = ({
  loading,
  filteredTenants,
  hasActiveFilters,
  mutatingTenantId,
  onResetFilters,
  renderActivityPill,
  onPlanChange,
  onOpenTenantDetail,
  onImpersonate,
  onOpenAddons,
  onOpenPayment,
  onToggleStatus,
}) => {
  if (loading) {
    return (
      <div className="bg-white rounded-2xl p-4">
        <PageListSkeleton rows={5} message="테넌트 목록" />
      </div>
    );
  }

  if (filteredTenants.length === 0) {
    return (
      <div className="bg-slate-800/50 rounded-2xl border border-slate-700/80 p-10 text-center space-y-3">
        <p className="text-sm font-bold text-slate-200">
          검색 조건에 일치하는 테넌트가 없습니다.
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            필터 초기화
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {/* 모바일 / 태블릿 카드 뷰 (< lg) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:hidden">
        {filteredTenants.map((tenant) => {
          const isBusy = mutatingTenantId === tenant.id;
          return (
            <div
              key={tenant.id}
              className="rounded-2xl bg-slate-800/70 border border-slate-700/80 p-4 space-y-3.5 shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-bold text-white text-base truncate">{tenant.name}</h2>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="text-[11px] font-mono text-slate-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-700">
                      {tenant.publicCode}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-700 text-slate-200">
                      {tenant.industryLabel}
                    </span>
                    {renderActivityPill(tenant)}
                  </div>
                </div>
                {tenant.isActive ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold shrink-0">
                    <CheckCircle2 className="w-3 h-3" />
                    정상
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-bold shrink-0">
                    <XCircle className="w-3 h-3" />
                    정지됨
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-900/60 rounded-xl p-3 border border-slate-700/60">
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block">대표자</span>
                  <span className="text-slate-200 block truncate">{tenant.ownerEmail}</span>
                  <span className="text-[11px] text-slate-400 tabular-nums">{tenant.ownerPhone}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">직원 / 고객</span>
                  <span className="font-bold text-slate-200 tabular-nums">
                    {tenant.staffCount}명 / {tenant.customerCount}명
                  </span>
                  <span className="block text-[11px] text-slate-400 tabular-nums">
                    만료: {tenant.subscriptionExpiresAt || '없음'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex-1">
                  <Select
                    aria-label={`${tenant.name} 구독 플랜`}
                    disabled={isBusy}
                    value={tenant.subscriptionPlan}
                    onChange={(e) => onPlanChange(tenant, e.target.value as SubscriptionPlan)}
                    options={PLAN_OPTIONS}
                  />
                </div>

                {tenant.subscriptionStatus === 'Active' && (
                  <span className="text-xs px-2.5 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 font-bold">
                    구독 정상
                  </span>
                )}
                {tenant.subscriptionStatus === 'Overdue' && (
                  <span className="text-xs px-2.5 py-2 rounded-xl bg-rose-500/20 text-rose-300 font-bold">
                    만료/연체
                  </span>
                )}
                {tenant.subscriptionStatus === 'Trial' && (
                  <span className="text-xs px-2.5 py-2 rounded-xl bg-blue-500/20 text-blue-300 font-bold">
                    체험중
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenTenantDetail(tenant)}
                  className="col-span-2 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-950 text-slate-100 border border-slate-600 text-xs font-bold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-blue-300" />
                  사용 현황 · 소속 계정 상세 보기
                </button>

                <button
                  type="button"
                  onClick={() => onImpersonate(tenant)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white border border-slate-500 text-xs font-bold cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  화면 보기
                </button>

                <button
                  type="button"
                  onClick={() => onOpenAddons(tenant)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 text-blue-100 border border-blue-400/50 text-xs font-bold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-300" />
                  애드온
                  {tenant.customAddons && tenant.customAddons.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-blue-500/40 text-white text-[10px] tabular-nums">
                      {tenant.customAddons.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenPayment(tenant)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-100 border border-emerald-400/50 text-xs font-bold cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5 text-emerald-300" />
                  납부 확인
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onToggleStatus(tenant)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-50 ${
                    tenant.isActive
                      ? 'bg-rose-600/20 hover:bg-rose-600/35 text-rose-200 border-rose-500/50'
                      : 'bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 border-emerald-500/50'
                  }`}
                >
                  {tenant.isActive ? '일시 정지' : '정상 복구'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 데스크탑 테이블 뷰 (>= lg) */}
      <div className="hidden lg:block bg-slate-800/50 rounded-2xl border border-slate-700/80 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <div className="w-full min-w-[960px] text-left text-xs text-slate-200 divide-y divide-slate-700/80" role="table">
            <div
              className="grid grid-cols-[1.6fr_0.9fr_1.4fr_1fr_1.2fr_0.7fr_1.8fr] bg-slate-800 text-slate-300 uppercase text-[11px] font-bold tracking-wider"
              role="row"
            >
              <div className="px-4 py-3.5" role="columnheader">사업장 / 공개코드</div>
              <div className="px-3 py-3.5" role="columnheader">업종 프리셋</div>
              <div className="px-3 py-3.5" role="columnheader">대표자 / 연락처</div>
              <div className="px-3 py-3.5 text-center" role="columnheader">규모 (직원/고객)</div>
              <div className="px-3 py-3.5" role="columnheader">구독 플랜 & 만료일</div>
              <div className="px-3 py-3.5 text-center" role="columnheader">상태</div>
              <div className="px-4 py-3.5 text-right" role="columnheader">관리 제어</div>
            </div>
            <div className="divide-y divide-slate-700/60 font-medium">
              {filteredTenants.map((tenant) => {
                const isBusy = mutatingTenantId === tenant.id;
                return (
                  <div
                    key={tenant.id}
                    className="grid grid-cols-[1.6fr_0.9fr_1.4fr_1fr_1.2fr_0.7fr_1.8fr] items-center hover:bg-slate-800/70 transition-colors"
                    role="row"
                  >
                    <div className="px-4 py-3.5" role="cell">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-slate-700/70 text-slate-200 border border-slate-600 flex items-center justify-center shrink-0">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold text-white text-sm">{tenant.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="text-[11px] text-slate-400 font-mono">
                              코드: {tenant.publicCode}
                            </span>
                            {renderActivityPill(tenant)}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-3 py-3.5" role="cell">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-700 text-slate-100 text-[11px] font-semibold border border-slate-600">
                        {tenant.industryLabel}
                      </span>
                    </div>

                    <div className="px-3 py-3.5 min-w-0" role="cell">
                      <div className="text-slate-100 truncate">{tenant.ownerEmail}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">{tenant.ownerPhone}</div>
                    </div>

                    <div className="px-3 py-3.5 text-center tabular-nums" role="cell">
                      <div className="inline-flex items-center gap-2 text-xs">
                        <span title="등록 직원 수" className="inline-flex items-center gap-1 text-slate-200">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          {tenant.staffCount}명
                        </span>
                        <span className="text-slate-600">/</span>
                        <span title="등록 고객/원생 수" className="inline-flex items-center gap-1 text-slate-300 font-semibold">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                          {tenant.customerCount}명
                        </span>
                      </div>
                    </div>

                    <div className="px-3 py-3.5" role="cell">
                      <div className="flex items-center gap-1.5 mb-1">
                        <div className="w-28">
                          <Select
                            selectSize="sm"
                            aria-label={`${tenant.name} 구독 플랜`}
                            disabled={isBusy}
                            value={tenant.subscriptionPlan}
                            onChange={(e) => onPlanChange(tenant, e.target.value as SubscriptionPlan)}
                            options={PLAN_OPTIONS}
                          />
                        </div>

                        {tenant.subscriptionStatus === 'Active' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                            정상
                          </span>
                        )}
                        {tenant.subscriptionStatus === 'Overdue' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                            만료/연체
                          </span>
                        )}
                        {tenant.subscriptionStatus === 'Trial' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">
                            체험중
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        <span>만료: {tenant.subscriptionExpiresAt || '기한 없음'}</span>
                      </div>
                    </div>

                    <div className="px-3 py-3.5 text-center" role="cell">
                      {tenant.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          정상
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-bold">
                          <XCircle className="w-3 h-3" />
                          정지됨
                        </span>
                      )}
                    </div>

                    <div className="px-4 py-3.5 text-right" role="cell">
                      <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onOpenTenantDetail(tenant)}
                          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-950 text-slate-100 border border-slate-600 text-[11px] font-bold transition-colors cursor-pointer"
                          title="소속 계정, 기능별 사용 건수 및 최근 감사 로그를 확인합니다"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-300" />
                          상세
                        </button>

                        <button
                          type="button"
                          onClick={() => onImpersonate(tenant)}
                          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-100 border border-slate-500 text-[11px] font-bold transition-colors cursor-pointer"
                          title="해당 사업장 관리자 화면으로 즉시 전환하여 문제를 점검합니다"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          화면 보기
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenAddons(tenant)}
                          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 text-blue-200 border border-blue-400/50 text-[11px] font-bold transition-colors cursor-pointer"
                          title="테넌트별 유료 Capability 애드온을 추가하거나 삭제합니다"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-blue-300" />
                          애드온 관리
                          {tenant.customAddons && tenant.customAddons.length > 0 && (
                            <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-blue-500/40 text-white text-[10px] tabular-nums">
                              {tenant.customAddons.length}
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenPayment(tenant)}
                          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 border border-emerald-500/40 text-[11px] font-bold transition-colors cursor-pointer"
                          title="계좌이체 입금을 확인하고 서비스 이용 기간을 연장합니다"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          납부 확인
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onToggleStatus(tenant)}
                          className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors border cursor-pointer disabled:opacity-50 ${
                            tenant.isActive
                              ? 'bg-rose-600/15 hover:bg-rose-600/30 text-rose-200 border-rose-500/40'
                              : 'bg-emerald-600/15 hover:bg-emerald-600/30 text-emerald-200 border-emerald-500/40'
                          }`}
                          title={
                            tenant.isActive
                              ? '사업장을 즉시 일시 정지 처리합니다'
                              : '사업장 이용을 다시 정상 활성화합니다'
                          }
                        >
                          {tenant.isActive ? '정지' : '복구'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
