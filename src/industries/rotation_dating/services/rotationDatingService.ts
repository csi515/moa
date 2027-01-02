import { getCoreClient, supabase } from '@/lib/supabase/client';
import type { Database, Json } from '@/lib/supabase/database.types';
import type { RotationSlot } from '../domain/rotationEngine';

export const DATING_VERIFY_DOCS_BUCKET = 'dating-verify-docs';

export type DatingVenueRow = Database['core']['Tables']['dating_venues']['Row'];
export type DatingEventRow = Database['core']['Tables']['dating_events']['Row'];
export type DatingRotationRow = Database['core']['Tables']['dating_rotations']['Row'];

export interface DatingOrgSettings {
  noshowThreshold: number;
  docRetentionDays: number;
}

export interface DatingApplicationWithCustomer {
  id: string;
  organization_id: string;
  event_id: string;
  customer_id: string;
  status: 'pending' | 'approved' | 'waitlist' | 'confirmed' | 'checked_in' | 'rejected' | 'cancelled';
  seat_code: string | null;
  access_token: string;
  cancel_reason: string | null;
  cancelled_at: string | null;
  refund_status: 'none' | 'pending' | 'refunded' | 'forfeited';
  fee_paid_manual: boolean;
  discount_amount: number;
  voucher_id: string | null;
  voucher_deducted_at: string | null;
  ledger_income_id: string | null;
  created_at: string;
  customer: {
    id: string;
    name: string;
    gender: 'M' | 'F';
    birth_year: number;
    phone: string;
    job_title: string | null;
    company_name: string | null;
    blocked_keywords: string[];
    verify_doc_url: string | null;
    verify_status: string;
    verify_note: string | null;
    noshow_count: number;
    is_blacklisted: boolean;
    blacklist_reason: string | null;
  } | null;
}

export interface ExpiredVerifyDocRow {
  customer_id: string;
  customer_name: string;
  verify_doc_url: string;
  last_event_date: string | null;
}

export interface DatingWaitlistCandidate {
  id: string;
  customer_name: string;
  gender: 'M' | 'F';
  created_at: string;
}

export interface DatingMatchPairAdmin {
  pair_key: string;
  app_a_id: string;
  app_a_name: string;
  app_a_seat: string | null;
  app_a_gender: 'M' | 'F';
  app_a_rank: number;
  app_b_id: string;
  app_b_name: string;
  app_b_seat: string | null;
  app_b_gender: 'M' | 'F';
  app_b_rank: number;
}

export interface DatingMatchResultsAdmin {
  event_id: string;
  reveal_at: string;
  is_revealed: boolean;
  total_votes: number;
  mutual_match_count: number;
  rank_stats: {
    rank_1: number;
    rank_2: number;
    rank_3: number;
  };
  matches: DatingMatchPairAdmin[];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function listDatingVenues(organizationId: string): Promise<DatingVenueRow[]> {
  const { data, error } = await getCoreClient()
    .from('dating_venues')
    .select('*')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createDatingVenue(
  organizationId: string,
  payload: Omit<DatingVenueRow, 'id' | 'organization_id' | 'is_active' | 'created_at' | 'updated_at'>
): Promise<DatingVenueRow> {
  const { data, error } = await getCoreClient()
    .from('dating_venues')
    .insert({ organization_id: organizationId, ...payload })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateDatingVenue(
  organizationId: string,
  venueId: string,
  patch: Partial<Omit<DatingVenueRow, 'id' | 'organization_id' | 'created_at' | 'updated_at'>>
): Promise<DatingVenueRow> {
  const { data, error } = await getCoreClient()
    .from('dating_venues')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', venueId)
    .eq('organization_id', organizationId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteDatingVenue(organizationId: string, venueId: string): Promise<void> {
  const { error } = await getCoreClient()
    .from('dating_venues')
    .delete()
    .eq('id', venueId)
    .eq('organization_id', organizationId);
  if (error) throw error;
}

export async function listDatingEvents(organizationId: string): Promise<DatingEventRow[]> {
  const { data, error } = await getCoreClient()
    .from('dating_events')
    .select('*')
    .eq('organization_id', organizationId)
    .order('event_date', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createDatingEvent(
  organizationId: string,
  payload: Omit<
    DatingEventRow,
    | 'id'
    | 'organization_id'
    | 'status'
    | 'current_round'
    | 'round_ends_at'
    | 'pnl_closed_at'
    | 'pnl_snapshot'
    | 'nps_campaign_id'
    | 'created_at'
    | 'updated_at'
  >
): Promise<DatingEventRow> {
  const { data, error } = await getCoreClient()
    .from('dating_events')
    .insert({ organization_id: organizationId, ...payload })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateDatingEvent(
  organizationId: string,
  eventId: string,
  patch: Partial<
    Omit<DatingEventRow, 'id' | 'organization_id' | 'created_at' | 'updated_at'>
  >
): Promise<DatingEventRow> {
  const { data, error } = await getCoreClient()
    .from('dating_events')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', eventId)
    .eq('organization_id', organizationId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteDatingEvent(organizationId: string, eventId: string): Promise<void> {
  const { error } = await getCoreClient()
    .from('dating_events')
    .delete()
    .eq('id', eventId)
    .eq('organization_id', organizationId);
  if (error) throw error;
}

export async function updateDatingEventLiveState(
  organizationId: string,
  eventId: string,
  patch: Partial<Pick<DatingEventRow, 'status' | 'current_round' | 'round_ends_at'>>
): Promise<void> {
  const { error } = await getCoreClient()
    .from('dating_events')
    .update(patch)
    .eq('id', eventId)
    .eq('organization_id', organizationId);
  if (error) throw error;
}

export async function getDatingOrgSettings(organizationId: string): Promise<DatingOrgSettings> {
  const { data, error } = await getCoreClient()
    .from('organizations')
    .select('settings')
    .eq('id', organizationId)
    .single();
  if (error) throw error;
  const settings = asRecord(data?.settings);
  const rawThreshold = Number(settings.dating_noshow_threshold ?? 2);
  const rawRetention = Number(settings.dating_verify_doc_retention_days ?? 30);
  return {
    noshowThreshold: Number.isFinite(rawThreshold) ? Math.min(10, Math.max(1, Math.round(rawThreshold))) : 2,
    docRetentionDays: Number.isFinite(rawRetention) ? Math.min(365, Math.max(7, Math.round(rawRetention))) : 30,
  };
}

export async function updateDatingOrgSettings(
  organizationId: string,
  settings: DatingOrgSettings
): Promise<DatingOrgSettings> {
  const { data, error } = await getCoreClient().rpc('update_dating_org_settings', {
    p_organization_id: organizationId,
    p_noshow_threshold: settings.noshowThreshold,
    p_doc_retention_days: settings.docRetentionDays,
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    noshowThreshold: Number(obj.dating_noshow_threshold ?? settings.noshowThreshold),
    docRetentionDays: Number(obj.dating_verify_doc_retention_days ?? settings.docRetentionDays),
  };
}

export async function listDatingApplications(
  organizationId: string,
  eventId?: string
): Promise<DatingApplicationWithCustomer[]> {
  const client = getCoreClient();
  let appQuery = client
    .from('dating_applications')
    .select(
      'id, organization_id, event_id, customer_id, status, seat_code, access_token, cancel_reason, cancelled_at, refund_status, fee_paid_manual, discount_amount, voucher_id, voucher_deducted_at, ledger_income_id, created_at'
    )
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });
  if (eventId) appQuery = appQuery.eq('event_id', eventId);

  const { data: apps, error: appErr } = await appQuery;
  if (appErr) throw appErr;
  if (!apps || apps.length === 0) return [];

  const customerIds = Array.from(new Set(apps.map((a) => a.customer_id)));
  const { data: customers, error: custErr } = await client
    .from('dating_customers')
    .select(
      'id, name, gender, birth_year, phone, job_title, company_name, blocked_keywords, verify_doc_url, verify_status, verify_note, noshow_count, is_blacklisted, blacklist_reason'
    )
    .eq('organization_id', organizationId)
    .in('id', customerIds);
  if (custErr) throw custErr;

  const custById = new Map((customers ?? []).map((c) => [c.id, c]));
  return apps.map((a) => {
    const c = custById.get(a.customer_id);
    const refund =
      a.refund_status === 'pending' || a.refund_status === 'refunded' || a.refund_status === 'forfeited'
        ? a.refund_status
        : 'none';
    return {
      id: a.id,
      organization_id: a.organization_id,
      event_id: a.event_id,
      customer_id: a.customer_id,
      status: a.status as DatingApplicationWithCustomer['status'],
      seat_code: a.seat_code,
      access_token: a.access_token,
      cancel_reason: a.cancel_reason,
      cancelled_at: a.cancelled_at,
      refund_status: refund,
      fee_paid_manual: Boolean(a.fee_paid_manual),
      discount_amount: Number(a.discount_amount ?? 0),
      voucher_id: a.voucher_id,
      voucher_deducted_at: a.voucher_deducted_at,
      ledger_income_id: a.ledger_income_id,
      created_at: a.created_at,
      customer: c
        ? {
            id: c.id,
            name: c.name,
            gender: c.gender === 'F' ? 'F' : 'M',
            birth_year: c.birth_year,
            phone: c.phone,
            job_title: c.job_title,
            company_name: c.company_name,
            blocked_keywords: c.blocked_keywords ?? [],
            verify_doc_url: c.verify_doc_url,
            verify_status: c.verify_status,
            verify_note: c.verify_note,
            noshow_count: c.noshow_count,
            is_blacklisted: c.is_blacklisted,
            blacklist_reason: c.blacklist_reason,
          }
        : null,
    };
  });
}

export async function processDatingApplication(
  applicationId: string,
  action: 'approve' | 'confirm' | 'reject' | 'check_in'
): Promise<{
  success: boolean;
  status?: string;
  seat_code?: string;
  already_checked_in?: boolean;
  error?: string;
}> {
  const { data, error } = await getCoreClient().rpc('process_dating_application_atomic', {
    p_application_id: applicationId,
    p_action: action,
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    success: Boolean(obj.success),
    status: typeof obj.status === 'string' ? obj.status : undefined,
    seat_code: typeof obj.seat_code === 'string' ? obj.seat_code : undefined,
    already_checked_in: obj.already_checked_in === true,
    error: typeof obj.error === 'string' ? obj.error : undefined,
  };
}

export async function setDatingCustomerVerification(
  organizationId: string,
  customerId: string,
  verifyStatus: 'pending' | 'verified' | 'rejected',
  verifyNote?: string
): Promise<void> {
  const { error } = await getCoreClient().rpc('set_dating_customer_verification', {
    p_organization_id: organizationId,
    p_customer_id: customerId,
    p_verify_status: verifyStatus,
    p_verify_note: verifyNote ?? null,
  });
  if (error) throw error;
}

export async function markDatingNoShowOrBlacklist(
  organizationId: string,
  customerId: string,
  action: 'noshow' | 'blacklist' | 'unblacklist',
  reason?: string,
  threshold?: number
): Promise<{ noshow_count: number; is_blacklisted: boolean; threshold: number }> {
  const { data, error } = await getCoreClient().rpc('mark_dating_noshow_and_blacklist', {
    p_organization_id: organizationId,
    p_customer_id: customerId,
    p_action: action,
    p_reason: reason ?? null,
    p_threshold: threshold ?? null,
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    noshow_count: Number(obj.noshow_count ?? 0),
    is_blacklisted: Boolean(obj.is_blacklisted),
    threshold: Number(obj.threshold ?? 2),
  };
}

export async function cancelDatingApplication(
  organizationId: string,
  applicationId: string,
  refundStatus: 'none' | 'pending' | 'refunded' | 'forfeited',
  reason?: string
): Promise<{ waitlistCandidate: DatingWaitlistCandidate | null }> {
  const { data, error } = await getCoreClient().rpc('cancel_dating_application_atomic', {
    p_organization_id: organizationId,
    p_application_id: applicationId,
    p_refund_status: refundStatus,
    p_reason: reason ?? null,
  });
  if (error) throw error;
  const obj = asRecord(data);
  const rawCandidate = obj.waitlist_candidate;
  if (rawCandidate && typeof rawCandidate === 'object' && !Array.isArray(rawCandidate)) {
    const c = rawCandidate as Record<string, unknown>;
    return {
      waitlistCandidate: {
        id: String(c.id ?? ''),
        customer_name: String(c.customer_name ?? '대기자'),
        gender: c.gender === 'F' ? 'F' : 'M',
        created_at: String(c.created_at ?? ''),
      },
    };
  }
  return { waitlistCandidate: null };
}

export async function listDatingMatchResultsAdmin(
  organizationId: string,
  eventId: string
): Promise<DatingMatchResultsAdmin> {
  const { data, error } = await getCoreClient().rpc('list_dating_match_results_admin', {
    p_organization_id: organizationId,
    p_event_id: eventId,
  });
  if (error) throw error;
  const obj = asRecord(data);
  const rankObj = asRecord(obj.rank_stats);
  const rawMatches = Array.isArray(obj.matches) ? obj.matches : [];
  const matches: DatingMatchPairAdmin[] = rawMatches
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && !Array.isArray(item)))
    .map((m) => ({
      pair_key: String(m.pair_key ?? ''),
      app_a_id: String(m.app_a_id ?? ''),
      app_a_name: String(m.app_a_name ?? ''),
      app_a_seat: typeof m.app_a_seat === 'string' ? m.app_a_seat : null,
      app_a_gender: m.app_a_gender === 'F' ? 'F' : 'M',
      app_a_rank: Number(m.app_a_rank ?? 1),
      app_b_id: String(m.app_b_id ?? ''),
      app_b_name: String(m.app_b_name ?? ''),
      app_b_seat: typeof m.app_b_seat === 'string' ? m.app_b_seat : null,
      app_b_gender: m.app_b_gender === 'F' ? 'F' : 'M',
      app_b_rank: Number(m.app_b_rank ?? 1),
    }));

  return {
    event_id: String(obj.event_id ?? eventId),
    reveal_at: String(obj.reveal_at ?? ''),
    is_revealed: Boolean(obj.is_revealed),
    total_votes: Number(obj.total_votes ?? 0),
    mutual_match_count: Number(obj.mutual_match_count ?? matches.length),
    rank_stats: {
      rank_1: Number(rankObj.rank_1 ?? 0),
      rank_2: Number(rankObj.rank_2 ?? 0),
      rank_3: Number(rankObj.rank_3 ?? 0),
    },
    matches,
  };
}

export async function listDatingRotations(
  organizationId: string,
  eventId: string
): Promise<DatingRotationRow[]> {
  const { data, error } = await getCoreClient()
    .from('dating_rotations')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('event_id', eventId)
    .order('round_no', { ascending: true })
    .order('table_no', { ascending: true, nullsFirst: false });
  if (error) throw error;
  return data ?? [];
}

export async function saveDatingRotations(
  organizationId: string,
  eventId: string,
  slots: RotationSlot[]
): Promise<void> {
  const payload: Json = slots.map((s) => ({
    round_no: s.roundNo,
    table_no: s.tableNo,
    male_app_id: s.maleAppId,
    female_app_id: s.femaleAppId,
    is_bye: s.isBye,
  }));
  const { data, error } = await getCoreClient().rpc('save_dating_rotations_atomic', {
    p_organization_id: organizationId,
    p_event_id: eventId,
    p_slots: payload,
  });
  if (error) throw error;
  const obj = asRecord(data);
  if (obj.success === false) {
    throw new Error(typeof obj.error === 'string' ? obj.error : '배정표 저장에 실패했습니다.');
  }
}

export async function createVerifyDocSignedUrl(
  storagePath: string,
  expiresInSeconds = 120
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(DATING_VERIFY_DOCS_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || '증빙 서류 열람 링크를 발급하지 못했습니다.');
  }
  return data.signedUrl;
}

export async function listExpiredDatingVerifyDocs(
  organizationId: string,
  retentionDays = 30
): Promise<ExpiredVerifyDocRow[]> {
  const { data, error } = await getCoreClient().rpc('list_expired_dating_verify_docs', {
    p_organization_id: organizationId,
    p_retention_days: retentionDays,
  });
  if (error) throw error;
  return (data ?? []) as ExpiredVerifyDocRow[];
}

export async function purgeExpiredDatingVerifyDoc(
  organizationId: string,
  customerId: string,
  storagePath: string,
  retentionDays = 30,
  reason = 'auto_retention_expired'
): Promise<void> {
  const { error: rmError } = await supabase.storage
    .from(DATING_VERIFY_DOCS_BUCKET)
    .remove([storagePath]);
  if (rmError) throw rmError;
  const { error: rpcError } = await getCoreClient().rpc('record_dating_verify_doc_purge', {
    p_organization_id: organizationId,
    p_customer_id: customerId,
    p_retention_days: retentionDays,
    p_reason: reason,
  });
  if (rpcError) throw rpcError;
}

export async function rotateDatingApplicationToken(
  organizationId: string,
  applicationId: string
): Promise<{ access_token: string; access_token_expires_at: string | null }> {
  const { data, error } = await getCoreClient().rpc('rotate_dating_application_token', {
    p_organization_id: organizationId,
    p_application_id: applicationId,
  });
  if (error) throw error;
  const obj = asRecord(data);
  if (!obj.success || typeof obj.access_token !== 'string') {
    throw new Error('전용 참여 링크 재발급에 실패했습니다.');
  }
  return {
    access_token: obj.access_token,
    access_token_expires_at:
      typeof obj.access_token_expires_at === 'string' ? obj.access_token_expires_at : null,
  };
}
