import { getCoreClient, supabase } from '@/lib/supabase/client';
import type { Database, Json } from '@/lib/supabase/database.types';
import type { RotationSlot } from '../domain/rotationEngine';

export const DATING_VERIFY_DOCS_BUCKET = 'dating-verify-docs';

export type DatingVenueRow = Database['core']['Tables']['dating_venues']['Row'];
export type DatingEventRow = Database['core']['Tables']['dating_events']['Row'];
export type DatingRotationRow = Database['core']['Tables']['dating_rotations']['Row'];

export interface DatingApplicationWithCustomer {
  id: string;
  organization_id: string;
  event_id: string;
  customer_id: string;
  status: 'pending' | 'approved' | 'waitlist' | 'confirmed' | 'checked_in' | 'rejected' | 'cancelled';
  seat_code: string | null;
  access_token: string;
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
  } | null;
}

export interface ExpiredVerifyDocRow {
  customer_id: string;
  customer_name: string;
  verify_doc_url: string;
  last_event_date: string | null;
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
    'id' | 'organization_id' | 'status' | 'current_round' | 'round_ends_at' | 'created_at' | 'updated_at'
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

export async function listDatingApplications(
  organizationId: string,
  eventId?: string
): Promise<DatingApplicationWithCustomer[]> {
  const client = getCoreClient();
  let appQuery = client
    .from('dating_applications')
    .select('id, organization_id, event_id, customer_id, status, seat_code, access_token, created_at')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });
  if (eventId) appQuery = appQuery.eq('event_id', eventId);

  const { data: apps, error: appErr } = await appQuery;
  if (appErr) throw appErr;
  if (!apps || apps.length === 0) return [];

  const customerIds = Array.from(new Set(apps.map((a) => a.customer_id)));
  const { data: customers, error: custErr } = await client
    .from('dating_customers')
    .select('id, name, gender, birth_year, phone, job_title, company_name, blocked_keywords, verify_doc_url, verify_status')
    .eq('organization_id', organizationId)
    .in('id', customerIds);
  if (custErr) throw custErr;

  const custById = new Map((customers ?? []).map((c) => [c.id, c]));
  return apps.map((a) => {
    const c = custById.get(a.customer_id);
    return {
      id: a.id,
      organization_id: a.organization_id,
      event_id: a.event_id,
      customer_id: a.customer_id,
      status: a.status as DatingApplicationWithCustomer['status'],
      seat_code: a.seat_code,
      access_token: a.access_token,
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
          }
        : null,
    };
  });
}

export async function processDatingApplication(
  applicationId: string,
  action: 'approve' | 'confirm' | 'reject' | 'check_in'
): Promise<{ success: boolean; status?: string; seat_code?: string; error?: string }> {
  const { data, error } = await getCoreClient().rpc('process_dating_application_atomic', {
    p_application_id: applicationId,
    p_action: action,
  });
  if (error) throw error;
  const obj = (data && typeof data === 'object' && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  return {
    success: Boolean(obj.success),
    status: typeof obj.status === 'string' ? obj.status : undefined,
    seat_code: typeof obj.seat_code === 'string' ? obj.seat_code : undefined,
    error: typeof obj.error === 'string' ? obj.error : undefined,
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
  const obj = (data && typeof data === 'object' && !Array.isArray(data) ? data : null) as Record<string, unknown> | null;
  if (obj && obj.success === false) {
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
  retentionDays = 30
): Promise<void> {
  const { error: rmError } = await supabase.storage
    .from(DATING_VERIFY_DOCS_BUCKET)
    .remove([storagePath]);
  if (rmError) throw rmError;
  const { error: rpcError } = await getCoreClient().rpc('record_dating_verify_doc_purge', {
    p_organization_id: organizationId,
    p_customer_id: customerId,
    p_retention_days: retentionDays,
    p_reason: 'auto_retention_expired',
  });
  if (rpcError) throw rpcError;
}
