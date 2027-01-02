import type { AddonBillingInfo } from './tenantAddonEngine';

export interface TenantPaymentLog {
  id: string;
  amount: number;
  depositorName: string;
  extendedMonths: number;
  previousExpiresAt: string | null;
  newExpiresAt: string;
  isTaxInvoiceIssued: boolean;
  memo?: string;
  approvedAt: string;
  approvedByAdminId: string;
}

export type SubscriptionPlan = 'Basic' | 'Pro' | 'Enterprise' | 'Free Trial';
export type SubscriptionStatus = 'Active' | 'Overdue' | 'Trial';

export interface AdminTenantSummary {
  id: string;
  name: string;
  industryType: string;
  industryLabel: string;
  publicCode: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  ownerEmail: string;
  ownerPhone: string;
  staffCount: number;
  customerCount: number;
  subscriptionPlan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt: string | null;
  paymentLogs: TenantPaymentLog[];
  customAddons: string[];
  addonBilling: AddonBillingInfo;
  activeCapabilities?: string[];
  lastSignInAt?: string | null;
  lastActivityAt?: string | null;
}

export type TenantActivityTier = 'today' | 'week' | 'quiet' | 'none';

export interface AdminUserMembership {
  organizationId: string;
  organizationName: string;
  industryType: string;
  industryLabel: string;
  publicCode: string;
  role: string;
  isActive: boolean;
  orgIsActive: boolean;
  joinedAt: string;
}

export interface AdminRegisteredUser {
  userId: string;
  email: string;
  fullName: string;
  provider: string;
  emailConfirmedAt: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  memberships: AdminUserMembership[];
}

export interface AdminRegisteredUsersResult {
  users: AdminRegisteredUser[];
  rpcUnavailable: boolean;
  errorMessage?: string;
}

export interface AdminTenantMemberDetail {
  userId: string;
  email: string;
  fullName: string;
  role: string;
  isActive: boolean;
  joinedAt: string;
  lastSignInAt: string | null;
}

export interface AdminTenantUsageMetric {
  key: string;
  label: string;
  count: number;
  lastAt: string | null;
}

export interface AdminTenantAuditItem {
  id: string;
  action: string;
  entityType: string | null;
  actorUserId: string | null;
  actorEmail: string;
  createdAt: string;
  afterData: Record<string, unknown> | null;
}

export interface AdminTenantDetail {
  organizationId: string;
  members: AdminTenantMemberDetail[];
  usage: AdminTenantUsageMetric[];
  recentAuditLogs: AdminTenantAuditItem[];
  rpcUnavailable?: boolean;
  errorMessage?: string;
}

export interface AdminTenantsFetchResult {
  tenants: AdminTenantSummary[];
  isFallback: boolean;
  reason?: 'error' | 'empty';
  errorMessage?: string;
}

export interface RawAdminOrgRow {
  id: string;
  name?: string | null;
  industry_type?: string | null;
  slug?: string | null;
  settings?: unknown;
  is_active?: boolean | null;
  public_code?: string | null;
  active_capabilities?: string[] | null;
  created_at?: string | null;
  updated_at?: string | null;
  staff_count?: number | null;
  customer_count?: number | null;
  owner_email_resolved?: string | null;
  last_sign_in_at?: string | null;
  last_activity_at?: string | null;
}

export interface RawAdminUserRow {
  user_id?: string | null;
  email?: string | null;
  full_name?: string | null;
  provider?: string | null;
  email_confirmed_at?: string | null;
  created_at?: string | null;
  last_sign_in_at?: string | null;
  memberships?: Array<{
    organization_id?: string | null;
    organization_name?: string | null;
    industry_type?: string | null;
    public_code?: string | null;
    role?: string | null;
    is_active?: boolean | null;
    org_is_active?: boolean | null;
    joined_at?: string | null;
  }> | null;
}

export interface ApprovePaymentParams {
  organizationId: string;
  orgName: string;
  adminId: string;
  amount: number;
  depositorName: string;
  extendedMonths: number;
  isTaxInvoiceIssued: boolean;
  memo?: string;
  currentExpiresAt?: string | null;
}
