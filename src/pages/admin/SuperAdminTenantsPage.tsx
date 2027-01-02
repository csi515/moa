import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  ShieldAlert,
  Users,
  AlertTriangle,
  RotateCcw,
  LogOut,
  Activity,
} from 'lucide-react';
import { useAuth } from '@/core/auth/AuthProvider';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { startImpersonation } from '@/core/auth/impersonationCoordinator';
import { logAdminAuditAction } from '@/services/admin/adminAuditLogService';
import {
  fetchAdminTenantsWithMeta,
  fetchAdminRegisteredUsers,
  fetchAdminTenantDetail,
  classifyTenantActivityTier,
  toggleTenantStatus,
  approveManualPayment,
  changeSubscriptionPlan,
  updateTenantAddons,
  isSampleTenantId,
  type AdminTenantSummary,
  type AdminRegisteredUser,
  type AdminTenantDetail,
  type SubscriptionPlan,
} from '@/services/admin/adminTenantService';
import {
  openConfirmDialog,
  showToast as showGlobalToast,
} from '@/shared/feedback/uiFeedback';
import { Button } from '@/shared/components/ui';
import { ManualPaymentModal } from './components/ManualPaymentModal';
import { TenantAddonManagerModal } from './components/TenantAddonManagerModal';
import { AdminUsersTab } from './components/AdminUsersTab';
import { TenantDetailDrawer } from './components/TenantDetailDrawer';
import { formatRelativeTimeKo } from './components/adminDateUtils';
import {
  AdminTenantKpiAndFilters,
  type AdminKpiFilter,
} from './components/AdminTenantKpiAndFilters';
import { AdminTenantsListSection } from './components/AdminTenantsListSection';

type KpiFilter = AdminKpiFilter;
type ConsoleTab = 'tenants' | 'users';

export const SuperAdminTenantsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { selectOrganization, organizations } = useOrganization();

  const [tenants, setTenants] = useState<AdminTenantSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fallbackMeta, setFallbackMeta] = useState<{
    isFallback: boolean;
    reason?: 'error' | 'empty';
    errorMessage?: string;
  }>({ isFallback: false });

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [industryFilter, setIndustryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [subscriptionFilter, setSubscriptionFilter] = useState<string>('all');
  const [mutatingTenantId, setMutatingTenantId] = useState<string | null>(null);

  // 수동 납부 확인 모달 상태
  const [selectedTenantForPayment, setSelectedTenantForPayment] =
    useState<AdminTenantSummary | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);

  // 유료 애드온 관리 모달 상태
  const [selectedTenantForAddon, setSelectedTenantForAddon] =
    useState<AdminTenantSummary | null>(null);
  const [isAddonModalOpen, setIsAddonModalOpen] = useState<boolean>(false);

  // 관제 탭 및 가입 계정·사업장 상세 드로어 상태
  const [activeConsoleTab, setActiveConsoleTab] = useState<ConsoleTab>('tenants');
  const [registeredUsers, setRegisteredUsers] = useState<AdminRegisteredUser[]>([]);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [usersLoadedOnce, setUsersLoadedOnce] = useState<boolean>(false);
  const [usersRpcUnavailable, setUsersRpcUnavailable] = useState<boolean>(false);
  const [usersError, setUsersError] = useState<string | undefined>(undefined);

  const [detailTenant, setDetailTenant] = useState<AdminTenantSummary | null>(null);
  const [tenantDetail, setTenantDetail] = useState<AdminTenantDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState<boolean>(false);

  const loadRegisteredUsers = async () => {
    try {
      setUsersLoading(true);
      setUsersError(undefined);
      const res = await fetchAdminRegisteredUsers();
      setRegisteredUsers(res.users);
      setUsersRpcUnavailable(res.rpcUnavailable);
      setUsersError(res.errorMessage);
      setUsersLoadedOnce(true);
    } finally {
      setUsersLoading(false);
    }
  };

  const handleSelectConsoleTab = (tab: ConsoleTab) => {
    setActiveConsoleTab(tab);
    if (tab === 'users' && !usersLoadedOnce && !usersLoading) {
      void loadRegisteredUsers();
    }
  };

  const handleOpenTenantDetail = async (tenantOrId: AdminTenantSummary | string) => {
    const target =
      typeof tenantOrId === 'string'
        ? tenants.find((t) => t.id === tenantOrId) ?? null
        : tenantOrId;
    if (!target) {
      showGlobalToast.warning('해당 사업장 정보를 목록에서 찾을 수 없습니다.');
      return;
    }
    setDetailTenant(target);
    setTenantDetail(null);
    setIsDetailDrawerOpen(true);
    setDetailLoading(true);
    try {
      const detail = await fetchAdminTenantDetail(target.id);
      setTenantDetail(detail);
    } finally {
      setDetailLoading(false);
    }
  };

  const renderActivityPill = (tenant: AdminTenantSummary) => {
    const tier = classifyTenantActivityTier(tenant.lastActivityAt, tenant.lastSignInAt);
    const labelMap = {
      today: '오늘 활동',
      week: '최근 7일',
      quiet: '휴면/저활동',
      none: '활동 없음',
    } as const;
    const styleMap = {
      today: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      week: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      quiet: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      none: 'bg-slate-700/70 text-slate-400 border-slate-600/70',
    } as const;
    const latestIso = tenant.lastActivityAt || tenant.lastSignInAt;
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${styleMap[tier]}`}
        title={
          latestIso
            ? `최근 활동/로그인: ${formatRelativeTimeKo(latestIso)}`
            : '기록된 활동이 없습니다'
        }
      >
        <Activity className="w-2.5 h-2.5" />
        {labelMap[tier]}
        {latestIso ? ` · ${formatRelativeTimeKo(latestIso)}` : ''}
      </span>
    );
  };

  const loadTenants = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await fetchAdminTenantsWithMeta();
      setTenants(res.tenants);
      setFallbackMeta({
        isFallback: res.isFallback,
        reason: res.reason,
        errorMessage: res.errorMessage,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '테넌트 목록을 조회하지 못했습니다.';
      setLoadError(msg);
      showGlobalToast.error(err, '테넌트 목록 조회 실패');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTenants();
  }, []);

  // 업종 고유 목록 추출
  const availableIndustries = useMemo(() => {
    const set = new Set<string>();
    tenants.forEach((t) => set.add(t.industryType));
    return Array.from(set);
  }, [tenants]);

  // 검색 및 필터링
  const filteredTenants = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tenants.filter((t) => {
      const matchesSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.ownerEmail.toLowerCase().includes(q) ||
        t.publicCode.toLowerCase().includes(q);

      const matchesIndustry =
        industryFilter === 'all' || t.industryType === industryFilter;

      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'active'
          ? t.isActive
          : !t.isActive;

      const matchesSubscription =
        subscriptionFilter === 'all' || t.subscriptionStatus === subscriptionFilter;

      return matchesSearch && matchesIndustry && matchesStatus && matchesSubscription;
    });
  }, [tenants, searchTerm, industryFilter, statusFilter, subscriptionFilter]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    industryFilter !== 'all' ||
    statusFilter !== 'all' ||
    subscriptionFilter !== 'all';

  const resetAllFilters = () => {
    setSearchTerm('');
    setIndustryFilter('all');
    setStatusFilter('all');
    setSubscriptionFilter('all');
  };

  // 통계 요약
  const stats = useMemo(() => {
    const total = tenants.length;
    const active = tenants.filter((t) => t.isActive).length;
    const suspended = total - active;
    const overdue = tenants.filter((t) => t.subscriptionStatus === 'Overdue').length;
    const trial = tenants.filter((t) => t.subscriptionStatus === 'Trial').length;
    return { total, active, suspended, overdue, trial };
  }, [tenants]);

  const activeKpiKey: KpiFilter | null = useMemo(() => {
    if (!hasActiveFilters) return 'all';
    if (industryFilter !== 'all' || searchTerm.trim()) return null;
    if (statusFilter === 'active' && subscriptionFilter === 'all') return 'active';
    if (statusFilter === 'suspended' && subscriptionFilter === 'all') return 'suspended';
    if (statusFilter === 'all' && subscriptionFilter === 'Overdue') return 'overdue';
    if (statusFilter === 'all' && subscriptionFilter === 'Trial') return 'trial';
    return null;
  }, [hasActiveFilters, industryFilter, searchTerm, statusFilter, subscriptionFilter]);

  const handleSelectKpiCard = (key: KpiFilter) => {
    setSearchTerm('');
    setIndustryFilter('all');
    if (key === 'all') {
      setStatusFilter('all');
      setSubscriptionFilter('all');
    } else if (key === 'active') {
      setStatusFilter('active');
      setSubscriptionFilter('all');
    } else if (key === 'suspended') {
      setStatusFilter('suspended');
      setSubscriptionFilter('all');
    } else if (key === 'overdue') {
      setStatusFilter('all');
      setSubscriptionFilter('Overdue');
    } else if (key === 'trial') {
      setStatusFilter('all');
      setSubscriptionFilter('Trial');
    }
  };

  // 1. 대리 접속 (Impersonation)
  const handleImpersonate = async (tenant: AdminTenantSummary) => {
    if (!user) return;
    try {
      startImpersonation(tenant.id, tenant.name, user.email || 'admin', {
        industryType: tenant.industryType,
        publicCode: tenant.publicCode,
        customAddons: tenant.customAddons,
        subscriptionPlan: tenant.subscriptionPlan,
        isActive: tenant.isActive,
      });
      await selectOrganization(tenant.id);
      void logAdminAuditAction({
        adminId: user.id,
        action: 'IMPERSONATE_LOGIN',
        targetOrgId: tenant.id,
        targetOrgName: tenant.name,
        details: {
          industryType: tenant.industryType,
          publicCode: tenant.publicCode,
          adminEmail: user.email ?? undefined,
        },
      });
      showGlobalToast.info(`'${tenant.name}' 사업장으로 대리 접속합니다.`);
      navigate('/workspace');
    } catch (err) {
      showGlobalToast.error(err, '대리 접속 중 오류가 발생했습니다.');
    }
  };

  // 2. 테넌트 상태 토글 (확인 모달 후 실행)
  const handleToggleStatus = (tenant: AdminTenantSummary) => {
    if (!user?.id) return;
    if (isSampleTenantId(tenant.id)) {
      showGlobalToast.warning('예시(샘플) 데이터는 실제 DB 상태를 변경할 수 없습니다.');
      return;
    }
    const isSuspending = tenant.isActive;
    openConfirmDialog({
      title: isSuspending ? '사업장 일시 정지 확인' : '사업장 정상 활성화 확인',
      message: isSuspending
        ? `'${tenant.name}' (${tenant.publicCode}) 사업장을 즉시 일시 정지하시겠습니까?\n정지 중에는 해당 사업장 사용자의 서비스 이용이 제한됩니다.`
        : `'${tenant.name}' (${tenant.publicCode}) 사업장을 다시 정상 운영 상태로 복구하시겠습니까?`,
      confirmText: isSuspending ? '일시 정지 실행' : '정상 활성화',
      isDestructive: isSuspending,
      onConfirm: async () => {
        try {
          setMutatingTenantId(tenant.id);
          const nextStatus = await toggleTenantStatus(
            tenant.id,
            tenant.isActive,
            user.id,
            tenant.name
          );
          setTenants((prev) =>
            prev.map((t) => (t.id === tenant.id ? { ...t, isActive: nextStatus } : t))
          );
          showGlobalToast.success(
            `'${tenant.name}' 사업장이 ${nextStatus ? '정상 활성화' : '일시 정지'}되었습니다.`
          );
        } catch (err) {
          showGlobalToast.error(err, '사업장 상태 변경에 실패했습니다.');
        } finally {
          setMutatingTenantId(null);
        }
      },
    });
  };

  // 3. 플랜 변경 (확인 모달 후 실행)
  const handlePlanChange = (tenant: AdminTenantSummary, newPlan: SubscriptionPlan) => {
    if (!user?.id) return;
    if (newPlan === tenant.subscriptionPlan) return;
    if (isSampleTenantId(tenant.id)) {
      showGlobalToast.warning('예시(샘플) 데이터는 실제 DB 플랜을 변경할 수 없습니다.');
      return;
    }
    openConfirmDialog({
      title: '구독 플랜 변경 확인',
      message: `'${tenant.name}'의 구독 플랜을 [${tenant.subscriptionPlan}] → [${newPlan}](으)로 변경하시겠습니까?`,
      confirmText: '플랜 변경',
      onConfirm: async () => {
        try {
          setMutatingTenantId(tenant.id);
          await changeSubscriptionPlan(
            tenant.id,
            newPlan,
            user.id,
            tenant.name
          );
          setTenants((prev) =>
            prev.map((t) =>
              t.id === tenant.id ? { ...t, subscriptionPlan: newPlan } : t
            )
          );
          showGlobalToast.success(
            `'${tenant.name}'의 구독 플랜이 ${newPlan}(으)로 변경되었습니다.`
          );
        } catch (err) {
          showGlobalToast.error(err, '플랜 변경에 실패했습니다.');
        } finally {
          setMutatingTenantId(null);
        }
      },
    });
  };

  // 4. 수동 납부 승인 처리
  const handleApprovePayment = async (data: {
    amount: number;
    depositorName: string;
    extendedMonths: number;
    isTaxInvoiceIssued: boolean;
    memo?: string;
  }) => {
    if (!selectedTenantForPayment || !user) return;
    if (isSampleTenantId(selectedTenantForPayment.id)) {
      throw new Error('예시(샘플) 테넌트에는 수동 납부를 승인할 수 없습니다.');
    }

    const res = await approveManualPayment({
      organizationId: selectedTenantForPayment.id,
      orgName: selectedTenantForPayment.name,
      adminId: user.id,
      amount: data.amount,
      depositorName: data.depositorName,
      extendedMonths: data.extendedMonths,
      isTaxInvoiceIssued: data.isTaxInvoiceIssued,
      memo: data.memo,
      currentExpiresAt: selectedTenantForPayment.subscriptionExpiresAt,
    });

    setTenants((prev) =>
      prev.map((t) =>
        t.id === selectedTenantForPayment.id
          ? {
              ...t,
              subscriptionExpiresAt: res.newExpiresAt,
              subscriptionStatus: 'Active',
              isActive: true,
              paymentLogs: [res.paymentLog, ...(t.paymentLogs || [])],
            }
          : t
      )
    );

    showGlobalToast.success(
      `'${selectedTenantForPayment.name}' 납부 확인 완료 (+${data.extendedMonths}개월 연장: ~${res.newExpiresAt})`
    );
  };

  // 5. 유료 애드온 저장 핸들러
  const handleSaveAddons = async (organizationId: string, updatedAddons: string[]) => {
    if (!user) return;
    if (isSampleTenantId(organizationId)) {
      throw new Error('예시(샘플) 테넌트의 애드온은 실제 DB에 저장할 수 없습니다.');
    }
    const target = tenants.find((t) => t.id === organizationId);
    const result = await updateTenantAddons(
      organizationId,
      updatedAddons,
      user.id,
      target?.name
    );
    setTenants((prev) =>
      prev.map((t) =>
        t.id === organizationId
          ? {
              ...t,
              customAddons: result.customAddons,
              addonBilling: result.addonBilling,
            }
          : t
      )
    );
    showGlobalToast.success(
      `'${target?.name || organizationId}' 애드온 설정이 저장 및 적용되었습니다.`
    );
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* 상단 헤더 */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="flex items-start gap-3">
            <div className="p-3 bg-slate-800 rounded-xl shadow-md border border-slate-700 text-rose-400 shrink-0">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  슈퍼 어드민 테넌트 관제 콘솔
                </h1>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold">
                  최고 관리자 전용
                </span>
                {user?.email && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-mono">
                    {user.email}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                전수 테넌트 운영 상태, 구독 플랜, 유료 애드온 및 대리 접속을 제어합니다. (대리 접속은 각 행의 &apos;화면 보기&apos;를 사용하세요)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void loadTenants();
                if (activeConsoleTab === 'users' || usersLoadedOnce) {
                  void loadRegisteredUsers();
                }
              }}
              disabled={loading || usersLoading}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold transition-colors border border-slate-600 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className={`w-4 h-4 ${loading || usersLoading ? 'animate-spin' : ''}`} />
              새로고침
            </button>

            {organizations.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/workspace')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors shadow-sm cursor-pointer"
              >
                <Building2 className="w-4 h-4" />
                소속 사업장
              </button>
            )}

            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/80 text-slate-200 hover:text-rose-200 text-xs font-bold transition-colors border border-slate-700 hover:border-rose-700/60 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              로그아웃
            </button>
          </div>
        </header>

        {/* 관제 탭 전환 바 (사업장 관제 | 가입 계정 현황) */}
        <div
          role="tablist"
          aria-label="관리자 관제 뷰 전환"
          className="inline-flex p-1 rounded-2xl bg-slate-800/90 border border-slate-700/80 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeConsoleTab === 'tenants'}
            onClick={() => handleSelectConsoleTab('tenants')}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeConsoleTab === 'tenants'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>사업장 관제</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                activeConsoleTab === 'tenants'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-700 text-slate-300'
              }`}
            >
              {tenants.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeConsoleTab === 'users'}
            onClick={() => handleSelectConsoleTab('users')}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeConsoleTab === 'users'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>가입 계정 현황</span>
            {usersLoadedOnce && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                  activeConsoleTab === 'users'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                {registeredUsers.length}
              </span>
            )}
          </button>
        </div>

        {activeConsoleTab === 'users' ? (
          <AdminUsersTab
            users={registeredUsers}
            loading={usersLoading}
            rpcUnavailable={usersRpcUnavailable}
            errorMessage={usersError}
            onRefresh={() => void loadRegisteredUsers()}
            onImpersonateOrg={(orgId) => {
              const target = tenants.find((t) => t.id === orgId);
              if (target) {
                void handleImpersonate(target);
              } else {
                showGlobalToast.warning('사업장 정보를 먼저 새로고침해 주세요.');
              }
            }}
            onOpenTenantDetail={(orgId) => void handleOpenTenantDetail(orgId)}
          />
        ) : (
          <>
        {/* Fallback / 조회 경고 배너 */}
        {fallbackMeta.isFallback && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-100">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-200">
                  {fallbackMeta.reason === 'empty'
                    ? '실시간 DB에 등록된 사업장이 없어 예시(샘플) 테넌트를 표시 중입니다.'
                    : '실시간 DB 조회에 실패하여 오프라인 예시(샘플) 테넌트를 표시 중입니다.'}
                </p>
                {fallbackMeta.errorMessage && (
                  <p className="text-amber-300/80 mt-0.5 font-mono">{fallbackMeta.errorMessage}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadTenants()}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 font-bold shrink-0 cursor-pointer"
            >
              다시 조회
            </button>
          </div>
        )}

        {loadError && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/60 p-4 flex items-center justify-between gap-3 text-xs text-rose-100">
            <span className="font-semibold">{loadError}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadTenants()}>
              재시도
            </Button>
          </div>
        )}

        <AdminTenantKpiAndFilters
          stats={stats}
          activeKpiKey={activeKpiKey}
          onSelectKpiCard={handleSelectKpiCard}
          searchTerm={searchTerm}
          onSearchTermChange={setSearchTerm}
          industryFilter={industryFilter}
          onIndustryFilterChange={setIndustryFilter}
          availableIndustries={availableIndustries}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          subscriptionFilter={subscriptionFilter}
          onSubscriptionFilterChange={setSubscriptionFilter}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetAllFilters}
        />

        <AdminTenantsListSection
          loading={loading}
          filteredTenants={filteredTenants}
          hasActiveFilters={hasActiveFilters}
          mutatingTenantId={mutatingTenantId}
          onResetFilters={resetAllFilters}
          renderActivityPill={renderActivityPill}
          onPlanChange={handlePlanChange}
          onOpenTenantDetail={(tenant) => void handleOpenTenantDetail(tenant)}
          onImpersonate={handleImpersonate}
          onOpenAddons={(tenant) => {
            setSelectedTenantForAddon(tenant);
            setIsAddonModalOpen(true);
          }}
          onOpenPayment={(tenant) => {
            setSelectedTenantForPayment(tenant);
            setIsPaymentModalOpen(true);
          }}
          onToggleStatus={handleToggleStatus}
        />
          </>
        )}
      </div>

      {/* 사업장 상세 사용 현황 · 소속 계정 드로어 */}
      <TenantDetailDrawer
        tenant={detailTenant}
        detail={tenantDetail}
        loading={detailLoading}
        isOpen={isDetailDrawerOpen}
        onClose={() => {
          setIsDetailDrawerOpen(false);
        }}
        onImpersonate={(t) => {
          setIsDetailDrawerOpen(false);
          void handleImpersonate(t);
        }}
        onOpenAddons={(t) => {
          setSelectedTenantForAddon(t);
          setIsAddonModalOpen(true);
        }}
        onOpenPayment={(t) => {
          setSelectedTenantForPayment(t);
          setIsPaymentModalOpen(true);
        }}
      />

      {/* 수동 납부 확인 모달 */}
      <ManualPaymentModal
        tenant={selectedTenantForPayment}
        isOpen={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setSelectedTenantForPayment(null);
        }}
        onApprove={handleApprovePayment}
      />

      {/* 유료 애드온 관리 모달 */}
      <TenantAddonManagerModal
        tenant={selectedTenantForAddon}
        isOpen={isAddonModalOpen}
        onClose={() => {
          setIsAddonModalOpen(false);
          setSelectedTenantForAddon(null);
        }}
        onSave={handleSaveAddons}
      />
    </div>
  );
};

export default SuperAdminTenantsPage;
