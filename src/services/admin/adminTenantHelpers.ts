import { getIndustryPreset } from '@/app/presets/presetRegistry';
import { toBusinessDateString } from '@/shared/utils/localDate';
import { calculateAddonBilling, type AddonBillingInfo } from './tenantAddonEngine';
import type {
  AdminTenantSummary,
  RawAdminOrgRow,
  SubscriptionPlan,
  SubscriptionStatus,
  TenantActivityTier,
  TenantPaymentLog,
} from './adminTenantTypes';

/** 예시(Fallback) 샘플 테넌트 ID 여부를 판별합니다. */
export function isSampleTenantId(organizationId: string): boolean {
  return organizationId.startsWith('org_') && organizationId.endsWith('_sample');
}

export function assertTenantWritable(organizationId: string): void {
  if (isSampleTenantId(organizationId)) {
    throw new Error('예시(샘플) 테넌트 데이터는 실제 DB에 저장할 수 없습니다.');
  }
}

export function isRpcUnavailableError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  const msg = (error.message || '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

/**
 * PostgREST .update() 또는 RPC 반환값에서 오류 및 실제 영향 행 존재 여부를 검증합니다.
 */
export function assertMutationSucceeded(
  error: { message?: string; code?: string } | null,
  affectedRow: unknown,
  actionLabel: string
): void {
  if (error) {
    throw new Error(
      `${actionLabel} 실패: ${error.message || error.code || '권한 또는 네트워크 오류'}`
    );
  }
  if (!affectedRow) {
    throw new Error(
      `${actionLabel}이(가) DB에 반영되지 않았습니다. (RLS 접근 권한 또는 대상 사업장을 확인해 주세요.)`
    );
  }
}

/**
 * 만료일 연장 계산 순수 함수
 */
export function calculateNewExpiryDate(
  currentExpiry: string | null | undefined,
  extendMonths: number,
  baseDate: Date = new Date()
): string {
  let targetDate: Date;

  if (currentExpiry) {
    const parsed = new Date(currentExpiry);
    if (!isNaN(parsed.getTime()) && parsed.getTime() > baseDate.getTime()) {
      targetDate = new Date(parsed);
    } else {
      targetDate = new Date(baseDate);
    }
  } else {
    targetDate = new Date(baseDate);
  }

  targetDate.setMonth(targetDate.getMonth() + extendMonths);
  return toBusinessDateString(targetDate);
}

/**
 * 구독 상태 판별 순수 함수
 */
export function determineSubscriptionStatus(
  plan: SubscriptionPlan,
  expiryDate: string | null | undefined,
  now: Date = new Date()
): SubscriptionStatus {
  if (plan === 'Free Trial') {
    if (!expiryDate) return 'Trial';
    const parsed = new Date(expiryDate);
    if (!isNaN(parsed.getTime()) && parsed.getTime() < now.getTime()) {
      return 'Overdue';
    }
    return 'Trial';
  }

  if (!expiryDate) return 'Active';

  const parsed = new Date(expiryDate);
  if (!isNaN(parsed.getTime()) && parsed.getTime() < now.getTime()) {
    return 'Overdue';
  }

  return 'Active';
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function mapOrgRowToAdminSummary(
  org: RawAdminOrgRow,
  staffCountMap?: Record<string, number>,
  customerCountMap?: Record<string, number>
): AdminTenantSummary {
  const settings = asRecord(org.settings);
  const industryType = org.industry_type || 'general_academy';
  const preset = getIndustryPreset(industryType);
  const plan = (settings.subscription_plan as SubscriptionPlan | undefined) || 'Pro';
  const expiresAt = typeof settings.subscription_expires_at === 'string'
    ? settings.subscription_expires_at
    : null;
  const paymentLogs = Array.isArray(settings.payment_logs)
    ? (settings.payment_logs as TenantPaymentLog[])
    : [];
  const customAddons = Array.isArray(settings.custom_addons)
    ? settings.custom_addons.filter((v): v is string => typeof v === 'string')
    : [];
  const rawBilling = settings.addon_billing as AddonBillingInfo | undefined;
  const addonBilling: AddonBillingInfo = rawBilling || calculateAddonBilling(plan, customAddons);

  const staffFromSettings = typeof settings.staff_count === 'number' ? settings.staff_count : 1;
  const customerFromSettings = typeof settings.customer_count === 'number' ? settings.customer_count : 0;

  return {
    id: org.id,
    name: org.name || '미설정 사업장',
    industryType,
    industryLabel: preset?.name || industryType || '일반 사업장',
    publicCode: org.public_code || org.id.substring(0, 8),
    isActive: org.is_active !== false,
    createdAt: org.created_at || new Date().toISOString(),
    updatedAt: org.updated_at || org.created_at || new Date().toISOString(),
    ownerEmail:
      (typeof org.owner_email_resolved === 'string' && org.owner_email_resolved) ||
      (typeof settings.owner_email === 'string' && settings.owner_email) ||
      (typeof settings.director_email === 'string' && settings.director_email) ||
      'owner@tenant.io',
    ownerPhone:
      (typeof settings.business_phone === 'string' && settings.business_phone) ||
      (typeof settings.phone === 'string' && settings.phone) ||
      '010-0000-0000',
    staffCount: org.staff_count ?? staffCountMap?.[org.id] ?? staffFromSettings,
    customerCount: org.customer_count ?? customerCountMap?.[org.id] ?? customerFromSettings,
    subscriptionPlan: plan,
    subscriptionStatus: determineSubscriptionStatus(plan, expiresAt),
    subscriptionExpiresAt: expiresAt,
    paymentLogs,
    customAddons,
    addonBilling,
    activeCapabilities: Array.isArray(org.active_capabilities) ? org.active_capabilities : undefined,
    lastSignInAt: org.last_sign_in_at ?? null,
    lastActivityAt: org.last_activity_at ?? null,
  };
}

/**
 * 사업장의 최근 로그인/업무 활동 일시를 기준으로 활성 티어를 판별합니다.
 */
export function classifyTenantActivityTier(
  lastActivityAt?: string | null,
  lastSignInAt?: string | null,
  now: Date = new Date()
): TenantActivityTier {
  const candidates = [lastActivityAt, lastSignInAt]
    .map((v) => (v ? new Date(v).getTime() : NaN))
    .filter((t) => !isNaN(t));

  if (candidates.length === 0) return 'none';
  const latestMs = Math.max(...candidates);
  const diffDays = (now.getTime() - latestMs) / (1000 * 60 * 60 * 24);
  if (diffDays <= 1) return 'today';
  if (diffDays <= 7) return 'week';
  return 'quiet';
}
