import { getCoreClient } from '@/lib/supabase/client';
import {
  readPointsPolicySettings,
  type PointsPolicySettings,
} from '@/shared/loyalty/pointsPolicySettings';
import {
  calculateNpsSummary,
  type NpsSummaryResult,
  type SurveyResponseItem,
} from '@/capabilities/nps_survey_collector/domain/npsSurveyEngine';

export interface DatingPassOption {
  id: string;
  pass_name: string;
  remaining_count: number;
  expires_at: string;
}

export interface DatingEventLedgerSummary {
  ledgerIncome: number;
  ledgerExpense: number;
  netProfit: number;
  incomeCount: number;
  expenseCount: number;
}

export interface DatingPnlSnapshot {
  event_id: string;
  ledger_income: number;
  ledger_expense: number;
  net_profit: number;
  ledger_paid_count: number;
  manual_paid_count: number;
  unpaid_count: number;
  closed_at: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function listAvailableDatingPasses(
  organizationId: string
): Promise<DatingPassOption[]> {
  const { data, error } = await getCoreClient()
    .from('passes')
    .select('id, pass_name, remaining_count, expires_at')
    .eq('tenant_id', organizationId)
    .eq('is_active', true)
    .is('deleted_at', null)
    .gt('remaining_count', 0)
    .order('expires_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function confirmDatingApplicationWithFinance(params: {
  organizationId: string;
  applicationId: string;
  passId?: string | null;
  discountAmount?: number;
  recordLedger: boolean;
  paymentMethod?: 'transfer' | 'card' | 'cash' | 'online';
  feePaidManual?: boolean;
}): Promise<{
  success: boolean;
  status?: string;
  seat_code?: string;
  ledger_income_id?: string | null;
  voucher_deducted?: boolean;
  error?: string;
}> {
  const { data, error } = await getCoreClient().rpc('confirm_dating_application_with_finance', {
    p_organization_id: params.organizationId,
    p_application_id: params.applicationId,
    p_pass_id: params.passId ?? null,
    p_discount_amount: params.discountAmount ?? 0,
    p_record_ledger: params.recordLedger,
    p_payment_method: params.paymentMethod ?? 'transfer',
    p_fee_paid_manual: params.feePaidManual ?? true,
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    success: Boolean(obj.success),
    status: typeof obj.status === 'string' ? obj.status : undefined,
    seat_code: typeof obj.seat_code === 'string' ? obj.seat_code : undefined,
    ledger_income_id: typeof obj.ledger_income_id === 'string' ? obj.ledger_income_id : null,
    voucher_deducted: obj.voucher_deducted === true,
    error: typeof obj.error === 'string' ? obj.error : undefined,
  };
}

export async function recordDatingEventExpense(params: {
  organizationId: string;
  eventId: string;
  kind: 'venue_rental' | 'snack' | 'other';
  amount: number;
  description: string;
  paymentMethod?: 'transfer' | 'card' | 'cash';
}): Promise<{ success: boolean; expense_id?: string; error?: string }> {
  const { data, error } = await getCoreClient().rpc('record_dating_event_expense', {
    p_organization_id: params.organizationId,
    p_event_id: params.eventId,
    p_kind: params.kind,
    p_amount: params.amount,
    p_description: params.description,
    p_payment_method: params.paymentMethod ?? 'transfer',
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    success: Boolean(obj.success),
    expense_id: typeof obj.expense_id === 'string' ? obj.expense_id : undefined,
    error: typeof obj.error === 'string' ? obj.error : undefined,
  };
}

export async function listDatingEventLedgerSummary(
  organizationId: string,
  eventId: string
): Promise<DatingEventLedgerSummary> {
  const client = getCoreClient();
  const [incomeRes, expenseRes] = await Promise.all([
    client
      .from('income_entries')
      .select('amount')
      .eq('organization_id', organizationId)
      .eq('source_type', 'dating_event')
      .filter('metadata->>event_id', 'eq', eventId),
    client
      .from('expenses')
      .select('amount')
      .eq('organization_id', organizationId)
      .filter('metadata->>source_type', 'eq', 'dating_event')
      .filter('metadata->>event_id', 'eq', eventId),
  ]);
  if (incomeRes.error) throw incomeRes.error;
  if (expenseRes.error) throw expenseRes.error;

  const incomeRows = incomeRes.data ?? [];
  const expenseRows = expenseRes.data ?? [];
  const ledgerIncome = incomeRows.reduce((acc, r) => acc + Number(r.amount || 0), 0);
  const ledgerExpense = expenseRows.reduce((acc, r) => acc + Number(r.amount || 0), 0);

  return {
    ledgerIncome,
    ledgerExpense,
    netProfit: ledgerIncome - ledgerExpense,
    incomeCount: incomeRows.length,
    expenseCount: expenseRows.length,
  };
}

export async function closeDatingEventPnl(
  organizationId: string,
  eventId: string
): Promise<{ success: boolean; snapshot?: DatingPnlSnapshot; error?: string }> {
  const { data, error } = await getCoreClient().rpc('close_dating_event_pnl_atomic', {
    p_organization_id: organizationId,
    p_event_id: eventId,
  });
  if (error) throw error;
  const obj = asRecord(data);
  const snap = asRecord(obj.snapshot);
  return {
    success: Boolean(obj.success),
    error: typeof obj.error === 'string' ? obj.error : undefined,
    snapshot: obj.snapshot
      ? {
          event_id: String(snap.event_id ?? eventId),
          ledger_income: Number(snap.ledger_income ?? 0),
          ledger_expense: Number(snap.ledger_expense ?? 0),
          net_profit: Number(snap.net_profit ?? 0),
          ledger_paid_count: Number(snap.ledger_paid_count ?? 0),
          manual_paid_count: Number(snap.manual_paid_count ?? 0),
          unpaid_count: Number(snap.unpaid_count ?? 0),
          closed_at: String(snap.closed_at ?? ''),
        }
      : undefined,
  };
}

export async function ensureDatingEventNpsCampaign(
  organizationId: string,
  eventId: string
): Promise<{ campaignId: string; created: boolean }> {
  const { data, error } = await getCoreClient().rpc('ensure_dating_event_nps_campaign', {
    p_organization_id: organizationId,
    p_event_id: eventId,
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    campaignId: String(obj.campaign_id ?? ''),
    created: Boolean(obj.created),
  };
}

export async function fetchDatingNpsSummary(
  organizationId: string,
  campaignId: string
): Promise<NpsSummaryResult> {
  const { data, error } = await getCoreClient()
    .from('nps_survey_responses')
    .select(
      'id, organization_id, campaign_id, respondent_name, respondent_phone, is_anonymous, nps_score, sentiment_category, instructor_rating, facility_rating, curriculum_rating, feedback_text, action_status, action_note, created_at'
    )
    .eq('organization_id', organizationId)
    .eq('campaign_id', campaignId);
  if (error) throw error;

  const items: SurveyResponseItem[] = (data ?? []).map((r) => ({
    id: r.id,
    organizationId: r.organization_id,
    campaignId: r.campaign_id,
    respondentName: r.respondent_name,
    respondentPhone: r.respondent_phone,
    isAnonymous: r.is_anonymous,
    npsScore: r.nps_score,
    sentimentCategory:
      r.sentiment_category === 'promoter' || r.sentiment_category === 'passive'
        ? r.sentiment_category
        : 'detractor',
    instructorRating: r.instructor_rating,
    facilityRating: r.facility_rating,
    curriculumRating: r.curriculum_rating,
    feedbackText: r.feedback_text,
    actionStatus:
      r.action_status === 'contacted' || r.action_status === 'resolved' || r.action_status === 'ignored'
        ? r.action_status
        : 'unreviewed',
    actionNote: r.action_note,
    createdAt: r.created_at,
  }));

  return calculateNpsSummary(items);
}

export async function getOrgPointsPolicy(organizationId: string): Promise<PointsPolicySettings> {
  const { data, error } = await getCoreClient()
    .from('organizations')
    .select('settings')
    .eq('id', organizationId)
    .single();
  if (error) throw error;
  return readPointsPolicySettings(data?.settings);
}

export async function updateOrgPointsPolicy(
  organizationId: string,
  next: PointsPolicySettings
): Promise<PointsPolicySettings> {
  const { data, error } = await getCoreClient().rpc('update_org_points_policy_settings', {
    p_organization_id: organizationId,
    p_enabled: next.enabled,
    p_earn_enabled: next.earnEnabled,
    p_earn_rate_percent: next.earnRatePercent,
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    enabled: Boolean(obj.enabled),
    earnEnabled: Boolean(obj.earnEnabled),
    earnRatePercent: Number(obj.earnRatePercent ?? next.earnRatePercent),
  };
}

export async function issueDatingRejoinPass(params: {
  organizationId: string;
  applicationId: string;
  passName?: string;
  validityDays?: number;
}): Promise<{
  success: boolean;
  passId: string;
  alreadyIssued: boolean;
  expiresAt?: string;
}> {
  const { data, error } = await getCoreClient().rpc('issue_dating_rejoin_pass', {
    p_organization_id: params.organizationId,
    p_application_id: params.applicationId,
    p_pass_name: params.passName ?? '로테이션 파티 재참가 할인권',
    p_validity_days: params.validityDays ?? 90,
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    success: Boolean(obj.success),
    passId: String(obj.pass_id ?? ''),
    alreadyIssued: Boolean(obj.already_issued),
    expiresAt: typeof obj.expires_at === 'string' ? obj.expires_at : undefined,
  };
}

