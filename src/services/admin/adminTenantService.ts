import { getCoreClient, type Organization } from '@/lib/supabase';
import type { Json } from '@/lib/supabase/database.types';
import { getIndustryPreset } from '@/app/presets/presetRegistry';
import { logAdminAuditAction } from './adminAuditLogService';
import { evictTenantMemoryCache } from '@/core/query/tenantQueryKeys';
import { calculateAddonBilling, type AddonBillingInfo } from './tenantAddonEngine';
import type {
  AdminRegisteredUser,
  AdminRegisteredUsersResult,
  AdminTenantAuditItem,
  AdminTenantDetail,
  AdminTenantMemberDetail,
  AdminTenantsFetchResult,
  AdminTenantSummary,
  AdminTenantUsageMetric,
  ApprovePaymentParams,
  RawAdminOrgRow,
  RawAdminUserRow,
  SubscriptionPlan,
  TenantPaymentLog,
} from './adminTenantTypes';
import {
  asRecord,
  assertMutationSucceeded,
  assertTenantWritable,
  calculateNewExpiryDate,
  classifyTenantActivityTier,
  determineSubscriptionStatus,
  isRpcUnavailableError,
  isSampleTenantId,
  mapOrgRowToAdminSummary,
} from './adminTenantHelpers';

export type {
  AdminRegisteredUser,
  AdminRegisteredUsersResult,
  AdminTenantAuditItem,
  AdminTenantDetail,
  AdminTenantMemberDetail,
  AdminTenantsFetchResult,
  AdminTenantSummary,
  AdminTenantUsageMetric,
  AdminUserMembership,
  ApprovePaymentParams,
  SubscriptionPlan,
  SubscriptionStatus,
  TenantActivityTier,
  TenantPaymentLog,
} from './adminTenantTypes';

export {
  assertMutationSucceeded,
  calculateNewExpiryDate,
  classifyTenantActivityTier,
  determineSubscriptionStatus,
  isRpcUnavailableError,
  isSampleTenantId,
};

/**
 * 전체 회원가입 계정 목록과 각 계정의 소속 사업장·역할·최근 로그인 일시를 조회합니다.
 */
export async function fetchAdminRegisteredUsers(): Promise<AdminRegisteredUsersResult> {
  try {
    const client = getCoreClient() as unknown as {
      rpc: (
        fn: string,
        args?: Record<string, unknown>
      ) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
    };
    const { data, error } = await client.rpc('admin_list_registered_users');
    if (error) {
      if (isRpcUnavailableError(error)) {
        return { users: [], rpcUnavailable: true, errorMessage: error.message };
      }
      return { users: [], rpcUnavailable: false, errorMessage: error.message };
    }

    const rows = Array.isArray(data) ? (data as unknown as RawAdminUserRow[]) : [];
    const users: AdminRegisteredUser[] = rows.map((row) => ({
      userId: String(row.user_id || ''),
      email: String(row.email || ''),
      fullName: String(row.full_name || ''),
      provider: String(row.provider || 'email'),
      emailConfirmedAt: row.email_confirmed_at ?? null,
      createdAt: row.created_at || new Date().toISOString(),
      lastSignInAt: row.last_sign_in_at ?? null,
      memberships: Array.isArray(row.memberships)
        ? row.memberships.map((m) => {
            const industryType = String(m.industry_type || 'general_academy');
            const preset = getIndustryPreset(industryType);
            return {
              organizationId: String(m.organization_id || ''),
              organizationName: String(m.organization_name || '미설정 사업장'),
              industryType,
              industryLabel: preset?.name || industryType,
              publicCode: String(m.public_code || ''),
              role: String(m.role || 'staff'),
              isActive: m.is_active !== false,
              orgIsActive: m.org_is_active !== false,
              joinedAt: m.joined_at || new Date().toISOString(),
            };
          })
        : [],
    }));

    return { users, rpcUnavailable: false };
  } catch (err) {
    return {
      users: [],
      rpcUnavailable: false,
      errorMessage: err instanceof Error ? err.message : '가입 계정 목록을 조회하지 못했습니다.',
    };
  }
}

interface RawTenantDetailResponse {
  organization_id?: string;
  members?: Array<{
    user_id?: string;
    email?: string;
    full_name?: string;
    role?: string;
    is_active?: boolean;
    joined_at?: string;
    last_sign_in_at?: string | null;
  }>;
  usage?: Array<{
    key?: string;
    label?: string;
    count?: number;
    last_at?: string | null;
  }>;
  recent_audit_logs?: Array<{
    id?: string;
    action?: string;
    entity_type?: string | null;
    actor_user_id?: string | null;
    actor_email?: string;
    created_at?: string;
    after_data?: Record<string, unknown> | null;
  }>;
}

/**
 * 특정 사업장의 소속 계정, 기능별 데이터 사용량, 최근 감사 로그를 상세 조회합니다.
 */
export async function fetchAdminTenantDetail(
  organizationId: string
): Promise<AdminTenantDetail> {
  if (!organizationId || isSampleTenantId(organizationId)) {
    return {
      organizationId,
      members: [],
      usage: [],
      recentAuditLogs: [],
      rpcUnavailable: false,
    };
  }

  try {
    const client = getCoreClient() as unknown as {
      rpc: (
        fn: string,
        args?: Record<string, unknown>
      ) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
    };
    const { data, error } = await client.rpc('admin_get_tenant_detail', {
      p_organization_id: organizationId,
    });
    if (error) {
      return {
        organizationId,
        members: [],
        usage: [],
        recentAuditLogs: [],
        rpcUnavailable: isRpcUnavailableError(error),
        errorMessage: error.message,
      };
    }

    const raw = (data && typeof data === 'object' && !Array.isArray(data)
      ? data
      : {}) as RawTenantDetailResponse;

    return {
      organizationId: raw.organization_id || organizationId,
      members: Array.isArray(raw.members)
        ? raw.members.map((m) => ({
            userId: String(m.user_id || ''),
            email: String(m.email || ''),
            fullName: String(m.full_name || ''),
            role: String(m.role || 'staff'),
            isActive: m.is_active !== false,
            joinedAt: m.joined_at || '',
            lastSignInAt: m.last_sign_in_at ?? null,
          }))
        : [],
      usage: Array.isArray(raw.usage)
        ? raw.usage.map((u) => ({
            key: String(u.key || ''),
            label: String(u.label || ''),
            count: typeof u.count === 'number' ? u.count : 0,
            lastAt: u.last_at ?? null,
          }))
        : [],
      recentAuditLogs: Array.isArray(raw.recent_audit_logs)
        ? raw.recent_audit_logs.map((a) => ({
            id: String(a.id || ''),
            action: String(a.action || ''),
            entityType: a.entity_type ?? null,
            actorUserId: a.actor_user_id ?? null,
            actorEmail: String(a.actor_email || ''),
            createdAt: a.created_at || '',
            afterData: a.after_data ?? null,
          }))
        : [],
    };
  } catch (err) {
    return {
      organizationId,
      members: [],
      usage: [],
      recentAuditLogs: [],
      errorMessage: err instanceof Error ? err.message : '상세 조회 오류',
    };
  }
}

/**
 * 사업장 전수 목록과 조회 출처(실제 DB vs Fallback)를 함께 조회합니다.
 */
export async function fetchAdminTenantsWithMeta(): Promise<AdminTenantsFetchResult> {
  try {
    const client = getCoreClient();

    // 1. 보안 Super-Admin RPC 우선 호출 (비소속 테넌트 및 정확한 직원/고객 수 포함)
    const { data: rpcData, error: rpcError } = await client.rpc('admin_list_tenants');
    if (!rpcError && Array.isArray(rpcData)) {
      if (rpcData.length === 0) {
        return {
          tenants: getFallbackAdminTenants(),
          isFallback: true,
          reason: 'empty',
        };
      }
      const mapped = (rpcData as unknown as RawAdminOrgRow[]).map((row) =>
        mapOrgRowToAdminSummary(row)
      );
      return { tenants: mapped, isFallback: false };
    }

    // RPC가 미배포(PGRST202/42883)인 경우에만 기존 직접 테이블 조회 경로 시도
    if (rpcError && !isRpcUnavailableError(rpcError)) {
      return {
        tenants: getFallbackAdminTenants(),
        isFallback: true,
        reason: 'error',
        errorMessage: rpcError.message,
      };
    }

    const { data: orgs, error } = await client
      .from('organizations')
      .select('id, name, industry_type, slug, settings, is_active, public_code, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (error) {
      return {
        tenants: getFallbackAdminTenants(),
        isFallback: true,
        reason: 'error',
        errorMessage: error.message,
      };
    }

    if (!orgs || orgs.length === 0) {
      return {
        tenants: getFallbackAdminTenants(),
        isFallback: true,
        reason: 'empty',
      };
    }

    const staffCountMap: Record<string, number> = {};
    const customerCountMap: Record<string, number> = {};

    try {
      const { data: staffData } = await client.from('staff').select('organization_id');
      if (staffData) {
        for (const s of staffData) {
          if (s.organization_id) {
            staffCountMap[s.organization_id] = (staffCountMap[s.organization_id] || 0) + 1;
          }
        }
      }
    } catch {
      // soft-fail
    }

    try {
      const { data: customerData } = await client.from('customers').select('organization_id');
      if (customerData) {
        for (const c of customerData) {
          if (c.organization_id) {
            customerCountMap[c.organization_id] = (customerCountMap[c.organization_id] || 0) + 1;
          }
        }
      }
    } catch {
      // soft-fail
    }

    const tenantsList = (orgs as unknown as RawAdminOrgRow[]).map((org) =>
      mapOrgRowToAdminSummary(org, staffCountMap, customerCountMap)
    );

    return {
      tenants: tenantsList,
      isFallback: false,
    };
  } catch (err) {
    console.warn('fetchAdminTenants error, returning fallback:', err);
    return {
      tenants: getFallbackAdminTenants(),
      isFallback: true,
      reason: 'error',
      errorMessage: err instanceof Error ? err.message : '알 수 없는 조회 오류',
    };
  }
}

/**
 * 사업장 전수 목록 및 종합 운영 메타데이터를 조회합니다.
 */
export async function fetchAdminTenants(): Promise<AdminTenantSummary[]> {
  const result = await fetchAdminTenantsWithMeta();
  return result.tenants;
}

/**
 * 대리 접속(Impersonation) 대상 사업장의 최신 메타를 조회합니다.
 */
export async function fetchAdminOrganizationForImpersonation(
  organizationId: string
): Promise<Organization | null> {
  if (!organizationId || isSampleTenantId(organizationId)) return null;

  try {
    const client = getCoreClient();
    const { data: rpcData, error: rpcError } = await client.rpc(
      'admin_get_tenant_for_impersonation',
      { p_organization_id: organizationId }
    );
    if (!rpcError && rpcData && typeof rpcData === 'object' && !Array.isArray(rpcData)) {
      return rpcData as unknown as Organization;
    }

    if (rpcError && !isRpcUnavailableError(rpcError)) {
      return null;
    }

    const { data: org, error } = await client
      .from('organizations')
      .select('*')
      .eq('id', organizationId)
      .maybeSingle();

    if (error || !org) return null;
    return org as unknown as Organization;
  } catch {
    return null;
  }
}

/**
 * 테넌트 상태(Active / Suspend) 토글 (RPC 우선 + 영향 행 검증)
 */
export async function toggleTenantStatus(
  organizationId: string,
  currentStatus: boolean,
  adminId: string,
  orgName?: string
): Promise<boolean> {
  assertTenantWritable(organizationId);
  const nextStatus = !currentStatus;
  const client = getCoreClient();

  const { data: rpcData, error: rpcError } = await client.rpc(
    'admin_toggle_tenant_status',
    {
      p_organization_id: organizationId,
      p_is_active: nextStatus,
    }
  );

  if (rpcError && isRpcUnavailableError(rpcError)) {
    const { data: updatedRow, error: updateError } = await client
      .from('organizations')
      .update({ is_active: nextStatus })
      .eq('id', organizationId)
      .select('id')
      .maybeSingle();

    assertMutationSucceeded(updateError, updatedRow, '사업장 상태 변경');
  } else {
    assertMutationSucceeded(rpcError, rpcData, '사업장 상태 변경');
  }

  await logAdminAuditAction({
    adminId,
    action: nextStatus ? 'ACTIVATE_TENANT' : 'SUSPEND_TENANT',
    targetOrgId: organizationId,
    targetOrgName: orgName,
    details: { previousStatus: currentStatus, nextStatus },
  });

  return nextStatus;
}

/**
 * 수동 계좌이체 납부 확인 및 이용기간 연장 승인 (RPC 우선 + 영향 행 검증)
 */
export async function approveManualPayment(
  params: ApprovePaymentParams
): Promise<{ newExpiresAt: string; paymentLog: TenantPaymentLog }> {
  assertTenantWritable(params.organizationId);
  const newExpiresAt = calculateNewExpiryDate(params.currentExpiresAt, params.extendedMonths);

  const paymentLog: TenantPaymentLog = {
    id: `pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    amount: params.amount,
    depositorName: params.depositorName,
    extendedMonths: params.extendedMonths,
    previousExpiresAt: params.currentExpiresAt || null,
    newExpiresAt,
    isTaxInvoiceIssued: params.isTaxInvoiceIssued,
    memo: params.memo,
    approvedAt: new Date().toISOString(),
    approvedByAdminId: params.adminId,
  };

  const client = getCoreClient();
  const { data: rpcData, error: rpcError } = await client.rpc(
    'admin_update_tenant_subscription',
    {
      p_organization_id: params.organizationId,
      p_expires_at: newExpiresAt,
      p_status: 'Active',
      p_payment_log: paymentLog as unknown as Json,
      p_activate: true,
    }
  );

  if (rpcError && isRpcUnavailableError(rpcError)) {
    const { data: org, error: selectError } = await client
      .from('organizations')
      .select('settings')
      .eq('id', params.organizationId)
      .single();

    if (selectError) {
      throw new Error(`사업장 설정 조회 실패: ${selectError.message}`);
    }

    const existingSettings = asRecord((org as unknown as { settings?: unknown } | null)?.settings);
    const prevLogs: TenantPaymentLog[] = Array.isArray(existingSettings.payment_logs)
      ? (existingSettings.payment_logs as TenantPaymentLog[])
      : [];

    const nextSettings = {
      ...existingSettings,
      subscription_expires_at: newExpiresAt,
      subscription_status: 'Active',
      payment_logs: [paymentLog, ...prevLogs],
    };

    const { data: updatedRow, error: updateError } = await client
      .from('organizations')
      .update({
        settings: nextSettings as unknown as Json,
        is_active: true,
      })
      .eq('id', params.organizationId)
      .select('id')
      .maybeSingle();

    assertMutationSucceeded(updateError, updatedRow, '수동 납부 승인');
  } else {
    assertMutationSucceeded(rpcError, rpcData, '수동 납부 승인');
  }

  await logAdminAuditAction({
    adminId: params.adminId,
    action: 'APPROVE_MANUAL_PAYMENT',
    targetOrgId: params.organizationId,
    targetOrgName: params.orgName,
    details: {
      amount: params.amount,
      depositorName: params.depositorName,
      extendedMonths: params.extendedMonths,
      newExpiresAt,
      isTaxInvoiceIssued: params.isTaxInvoiceIssued,
    },
  });

  return { newExpiresAt, paymentLog };
}

/**
 * 테넌트 플랜 변경 (RPC 우선 + 영향 행 검증)
 */
export async function changeSubscriptionPlan(
  organizationId: string,
  newPlan: SubscriptionPlan,
  adminId: string,
  orgName?: string
): Promise<void> {
  assertTenantWritable(organizationId);
  const client = getCoreClient();

  const { data: rpcData, error: rpcError } = await client.rpc(
    'admin_update_tenant_subscription',
    {
      p_organization_id: organizationId,
      p_plan: newPlan,
    }
  );

  if (rpcError && isRpcUnavailableError(rpcError)) {
    const { data: org, error: selectError } = await client
      .from('organizations')
      .select('settings')
      .eq('id', organizationId)
      .single();

    if (selectError) {
      throw new Error(`사업장 플랜 조회 실패: ${selectError.message}`);
    }

    const existingSettings = asRecord((org as unknown as { settings?: unknown } | null)?.settings);
    const nextSettings = {
      ...existingSettings,
      subscription_plan: newPlan,
    };

    const { data: updatedRow, error: updateError } = await client
      .from('organizations')
      .update({ settings: nextSettings as unknown as Json })
      .eq('id', organizationId)
      .select('id')
      .maybeSingle();

    assertMutationSucceeded(updateError, updatedRow, '구독 플랜 변경');
  } else {
    assertMutationSucceeded(rpcError, rpcData, '구독 플랜 변경');
  }

  await logAdminAuditAction({
    adminId,
    action: 'CHANGE_SUBSCRIPTION_PLAN',
    targetOrgId: organizationId,
    targetOrgName: orgName,
    details: { newPlan },
  });
}

/**
 * 테넌트 커스텀 애드온 업데이트 및 월 청구 요금 자동 산출 (RPC 우선 + 영향 행 검증)
 */
export async function updateTenantAddons(
  organizationId: string,
  customAddons: string[],
  adminId: string,
  orgName?: string
): Promise<{ customAddons: string[]; addonBilling: AddonBillingInfo }> {
  assertTenantWritable(organizationId);
  const client = getCoreClient();

  let plan: SubscriptionPlan = 'Pro';
  let previousAddons: string[] = [];

  const { data: org, error: selectError } = await client
    .from('organizations')
    .select('settings')
    .eq('id', organizationId)
    .single();

  if (!selectError && org) {
    const existingSettings = asRecord((org as unknown as { settings?: unknown } | null)?.settings);
    plan = (existingSettings.subscription_plan as SubscriptionPlan) || 'Pro';
    previousAddons = Array.isArray(existingSettings.custom_addons)
      ? existingSettings.custom_addons.filter((v): v is string => typeof v === 'string')
      : [];
  } else if (selectError && !isRpcUnavailableError(selectError)) {
    // RPC가 있는 경우 settings 조회 실패 시에도 RPC 자체에서 FOR UPDATE 로 기존 settings를 읽음
  }

  const addonBilling = calculateAddonBilling(plan, customAddons);

  const { data: rpcData, error: rpcError } = await client.rpc(
    'admin_update_tenant_addons',
    {
      p_organization_id: organizationId,
      p_custom_addons: customAddons as unknown as Json,
      p_addon_billing: addonBilling as unknown as Json,
    }
  );

  let finalBilling = addonBilling;

  if (rpcError && isRpcUnavailableError(rpcError)) {
    if (selectError) {
      throw new Error(`사업장 애드온 설정 조회 실패: ${selectError.message}`);
    }
    const existingSettings = asRecord((org as unknown as { settings?: unknown } | null)?.settings);
    const nextSettings = {
      ...existingSettings,
      custom_addons: customAddons,
      addon_billing: addonBilling,
    };

    const { data: updatedRow, error: updateError } = await client
      .from('organizations')
      .update({ settings: nextSettings as unknown as Json })
      .eq('id', organizationId)
      .select('id')
      .maybeSingle();

    assertMutationSucceeded(updateError, updatedRow, '유료 애드온 저장');
  } else {
    assertMutationSucceeded(rpcError, rpcData, '유료 애드온 저장');
    const rpcSettings = asRecord(asRecord(rpcData).settings);
    if (rpcSettings.addon_billing && typeof rpcSettings.addon_billing === 'object') {
      finalBilling = rpcSettings.addon_billing as AddonBillingInfo;
    }
  }

  evictTenantMemoryCache();

  await logAdminAuditAction({
    adminId,
    action: 'UPDATE_TENANT_ADDONS',
    targetOrgId: organizationId,
    targetOrgName: orgName,
    details: {
      previousAddons,
      newAddons: customAddons,
      addonBilling: finalBilling,
    },
  });

  return { customAddons, addonBilling: finalBilling };
}

function getFallbackAdminTenants(): AdminTenantSummary[] {
  return [
    {
      id: 'org_piano_sample',
      name: '쇼팽 음악학원',
      industryType: 'piano',
      industryLabel: '피아노·음악학원',
      publicCode: 'CHOPIN01',
      isActive: true,
      createdAt: '2026-01-15T09:00:00Z',
      updatedAt: '2026-10-17T14:30:00Z',
      ownerEmail: 'director@chopin.edu',
      ownerPhone: '010-1234-5678',
      staffCount: 4,
      customerCount: 68,
      subscriptionPlan: 'Pro',
      subscriptionStatus: 'Active',
      subscriptionExpiresAt: '2026-12-31',
      paymentLogs: [
        {
          id: 'pay_init_1',
          amount: 300000,
          depositorName: '김쇼팽',
          extendedMonths: 12,
          previousExpiresAt: null,
          newExpiresAt: '2026-12-31',
          isTaxInvoiceIssued: true,
          memo: '연간 구독료 일괄 입금',
          approvedAt: '2026-01-15T09:10:00Z',
          approvedByAdminId: 'super_admin_sys',
        },
      ],
      customAddons: ['approval_workflow'],
      addonBilling: calculateAddonBilling('Pro', ['approval_workflow']),
    },
    {
      id: 'org_mfg_sample',
      name: '(주)대성 정밀가공',
      industryType: 'manufacturing_light',
      industryLabel: '제조·가공업 (공정/BOM/품질)',
      publicCode: 'DS-PREC01',
      isActive: true,
      createdAt: '2026-03-01T10:00:00Z',
      updatedAt: '2026-10-16T18:20:00Z',
      ownerEmail: 'ceo@daesung.co.kr',
      ownerPhone: '010-9876-5432',
      staffCount: 12,
      customerCount: 24,
      subscriptionPlan: 'Enterprise',
      subscriptionStatus: 'Active',
      subscriptionExpiresAt: '2027-02-28',
      paymentLogs: [],
      customAddons: ['equipment_lifecycle', 'resources'],
      addonBilling: calculateAddonBilling('Enterprise', ['equipment_lifecycle', 'resources']),
    },
    {
      id: 'org_pilates_sample',
      name: '라움 필라테스 본점',
      industryType: 'pilates',
      industryLabel: '필라테스·요가 스튜디오',
      publicCode: 'RAUM001',
      isActive: false,
      createdAt: '2025-11-20T11:00:00Z',
      updatedAt: '2026-09-10T12:00:00Z',
      ownerEmail: 'master@raum.kr',
      ownerPhone: '010-5555-4444',
      staffCount: 3,
      customerCount: 110,
      subscriptionPlan: 'Pro',
      subscriptionStatus: 'Overdue',
      subscriptionExpiresAt: '2026-08-31',
      paymentLogs: [],
      customAddons: [],
      addonBilling: calculateAddonBilling('Pro', []),
    },
    {
      id: 'org_boxing_sample',
      name: '골든 복싱 클럽',
      industryType: 'boxing_club',
      industryLabel: '복싱·격투기 도장',
      publicCode: 'GOLDEN99',
      isActive: true,
      createdAt: '2026-09-01T14:00:00Z',
      updatedAt: '2026-10-17T11:00:00Z',
      ownerEmail: 'coach@goldenboxing.com',
      ownerPhone: '010-3333-2222',
      staffCount: 2,
      customerCount: 45,
      subscriptionPlan: 'Free Trial',
      subscriptionStatus: 'Trial',
      subscriptionExpiresAt: '2026-10-25',
      paymentLogs: [],
      customAddons: [],
      addonBilling: calculateAddonBilling('Free Trial', []),
    },
  ];
}
