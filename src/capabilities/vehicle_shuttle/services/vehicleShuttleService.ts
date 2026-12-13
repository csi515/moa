import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import type { BoardingCheckRecord, BoardingStatus } from '../domain/vehicleShuttleEngine';

export async function fetchShuttleBoardingLogs(
  orgId: string,
  boardingDate: string
): Promise<BoardingCheckRecord[]> {
  if (!orgId || !isSupabaseConfigured()) return [];
  const { data, error } = await getCoreClient()
    .from('shuttle_boarding_logs' as never)
    .select('customer_id, stop_id, status, logged_at')
    .eq('organization_id', orgId)
    .eq('boarding_date', boardingDate);
  if (error || !Array.isArray(data)) return [];
  return data.map((r: Record<string, unknown>) => ({
    studentId: String(r.customer_id),
    stopId: String(r.stop_id),
    status: String(r.status) as BoardingStatus,
    timestamp: String(r.logged_at ?? ''),
  }));
}

export async function upsertShuttleBoardingLog(params: {
  orgId: string;
  routeId: string;
  stopId: string;
  studentId: string;
  boardingDate: string;
  status: BoardingStatus;
  loggedAt: string;
}): Promise<void> {
  if (!params.orgId || !isSupabaseConfigured()) return;
  await getCoreClient()
    .from('shuttle_boarding_logs' as never)
    .upsert(
      {
        organization_id: params.orgId,
        route_id: params.routeId,
        stop_id: params.stopId,
        customer_id: params.studentId,
        student_name: params.studentId.replace('std-', ''),
        boarding_date: params.boardingDate,
        status: params.status,
        logged_at: params.loggedAt,
      } as never,
      { onConflict: 'organization_id,route_id,stop_id,customer_id,boarding_date' }
    );
}
