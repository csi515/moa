import { getCoreClient } from '@/lib/supabase/client';
import type { RotationSlot } from '../domain/rotationEngine';

export interface DatingVenueRow {
  id: string;
  organization_id: string;
  name: string;
  region: string | null;
  address: string | null;
  capacity: number;
  rental_fee: number;
  snack_cost_per_person: number;
  contact_info: string | null;
  is_active: boolean;
}

export interface DatingEventRow {
  id: string;
  organization_id: string;
  venue_id: string | null;
  title: string;
  theme: string | null;
  event_date: string;
  max_male: number;
  max_female: number;
  price: number;
  bank_info: string | null;
  status: 'recruiting' | 'ongoing' | 'voting' | 'finished' | 'cancelled';
  current_round: number;
  round_ends_at: string | null;
  reveal_at: string;
}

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

const db = () => getCoreClient() as unknown as {
  from: (table: string) => any;
  rpc: (fn: string, params?: Record<string, unknown>) => Promise<{ data: any; error: any }>;
};

export async function listDatingVenues(organizationId: string): Promise<DatingVenueRow[]> {
  const { data, error } = await db()
    .from('dating_venues')
    .select('*')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as DatingVenueRow[];
}

export async function createDatingVenue(
  organizationId: string,
  payload: Omit<DatingVenueRow, 'id' | 'organization_id' | 'is_active'>
): Promise<DatingVenueRow> {
  const { data, error } = await db()
    .from('dating_venues')
    .insert({ organization_id: organizationId, ...payload })
    .select('*')
    .single();
  if (error) throw error;
  return data as DatingVenueRow;
}

export async function listDatingEvents(organizationId: string): Promise<DatingEventRow[]> {
  const { data, error } = await db()
    .from('dating_events')
    .select('*')
    .eq('organization_id', organizationId)
    .order('event_date', { ascending: false });
  if (error) throw error;
  return (data ?? []) as DatingEventRow[];
}

export async function createDatingEvent(
  organizationId: string,
  payload: Omit<DatingEventRow, 'id' | 'organization_id' | 'status' | 'current_round' | 'round_ends_at'>
): Promise<DatingEventRow> {
  const { data, error } = await db()
    .from('dating_events')
    .insert({ organization_id: organizationId, ...payload })
    .select('*')
    .single();
  if (error) throw error;
  return data as DatingEventRow;
}

export async function updateDatingEventLiveState(
  eventId: string,
  patch: Partial<Pick<DatingEventRow, 'status' | 'current_round' | 'round_ends_at'>>
): Promise<void> {
  const { error } = await db()
    .from('dating_events')
    .update(patch)
    .eq('id', eventId);
  if (error) throw error;
}

export async function listDatingApplications(
  organizationId: string,
  eventId?: string
): Promise<DatingApplicationWithCustomer[]> {
  let q = db()
    .from('dating_applications')
    .select('id, organization_id, event_id, customer_id, status, seat_code, access_token, created_at, customer:dating_customers(id, name, gender, birth_year, phone, job_title, company_name, blocked_keywords, verify_doc_url, verify_status)')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });
  if (eventId) q = q.eq('event_id', eventId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as DatingApplicationWithCustomer[];
}

export async function processDatingApplication(
  applicationId: string,
  action: 'approve' | 'confirm' | 'reject' | 'check_in'
): Promise<{ success: boolean; status?: string; seat_code?: string; error?: string }> {
  const { data, error } = await db().rpc('process_dating_application_atomic', {
    p_application_id: applicationId,
    p_action: action,
  });
  if (error) throw error;
  return data as { success: boolean; status?: string; seat_code?: string; error?: string };
}

export async function saveDatingRotations(
  organizationId: string,
  eventId: string,
  slots: RotationSlot[]
): Promise<void> {
  const { error: delErr } = await db()
    .from('dating_rotations')
    .delete()
    .eq('event_id', eventId)
    .eq('organization_id', organizationId);
  if (delErr) throw delErr;

  if (slots.length === 0) return;
  const rows = slots.map((s) => ({
    organization_id: organizationId,
    event_id: eventId,
    round_no: s.roundNo,
    table_no: s.tableNo,
    male_app_id: s.maleAppId,
    female_app_id: s.femaleAppId,
    is_bye: s.isBye,
  }));
  const { error: insErr } = await db().from('dating_rotations').insert(rows);
  if (insErr) throw insErr;
}
