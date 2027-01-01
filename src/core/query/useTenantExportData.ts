import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import { createTenantQueryKey } from '@/core/query/tenantQueryKeys';
import { offlineTenantFallback } from '@/services/storage/offlineTenantFallback';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import {
  consultationRowToApp,
  customerRowToStudent,
  isStudentCustomer,
  paymentRowToInvoice,
} from '@/services/adapters/sync/mappers';
import { coreRowToSession } from '@/services/adapters/sync/attendanceEntityMappers';
import type { Student } from '@/types/customer';
import type { AttendanceRecord } from '@/types/attendance';

type TuitionInvoice = ReturnType<typeof paymentRowToInvoice>;
type Consultation = ReturnType<typeof consultationRowToApp>;

export interface TenantExportCounts {
  students: number;
  attendance: number;
  invoices: number;
  consultations: number;
}

/**
 * 데이터 내보내기 센터용 4대 대장 실시간 건수 조회 훅 (SSOT)
 */
export function useTenantExportCounts(organizationId?: string | null): TenantExportCounts {
  const refreshKey = useStorageRefresh();
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const { data: remoteCounts } = useQuery({
    queryKey: createTenantQueryKey(organizationId, 'export_center_counts'),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async (): Promise<TenantExportCounts | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const [studentsRes, attendanceRes, invoicesRes, consultationsRes] = await Promise.all([
        client
          .from('customers')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organizationId),
        client
          .from('attendance_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organizationId),
        client
          .from('payments')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organizationId),
        client
          .from('consultations')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organizationId),
      ]);
      return {
        students: studentsRes.count ?? 0,
        attendance: attendanceRes.count ?? 0,
        invoices: invoicesRes.count ?? 0,
        consultations: consultationsRes.count ?? 0,
      };
    },
  });

  return useMemo(() => {
    void refreshKey;
    if (remoteCounts) return remoteCounts;
    return {
      students: offlineTenantFallback.getStudents().length,
      attendance: offlineTenantFallback.getAttendance().length,
      invoices: offlineTenantFallback.getInvoices().length,
      consultations: offlineTenantFallback.getConsultations().length,
    };
  }, [remoteCounts, refreshKey]);
}

/** 내보내기용 원생 명부 조회 (DB SSOT + 오프라인 폴백) */
export async function fetchTenantExportStudents(
  organizationId?: string | null
): Promise<Student[]> {
  if (isSupabaseConfigured() && organizationId) {
    const client = getCoreClient();
    const { data, error } = await client
      .from('customers')
      .select('*')
      .eq('organization_id', organizationId);
    if (error) throw error;
    return (data ?? [])
      .filter((row) => isStudentCustomer((row as { metadata?: unknown }).metadata))
      .map((row) => customerRowToStudent(row as Parameters<typeof customerRowToStudent>[0]));
  }
  return offlineTenantFallback.getStudents();
}

/** 내보내기용 출결 기록 조회 (DB SSOT + 오프라인 폴백) */
export async function fetchTenantExportAttendance(
  organizationId?: string | null
): Promise<AttendanceRecord[]> {
  if (isSupabaseConfigured() && organizationId) {
    const client = getCoreClient();
    const [sessionsRes, customersRes] = await Promise.all([
      client
        .from('attendance_sessions')
        .select('*')
        .eq('organization_id', organizationId)
        .order('session_date', { ascending: false }),
      client
        .from('customers')
        .select('id, name')
        .eq('organization_id', organizationId),
    ]);
    if (sessionsRes.error) throw sessionsRes.error;
    const nameById = new Map<string, string>(
      (customersRes.data ?? []).map((c) => [
        (c as { id: string }).id,
        (c as { name?: string }).name || '',
      ])
    );
    return (sessionsRes.data ?? []).map((row) => {
      const s = coreRowToSession(row as Parameters<typeof coreRowToSession>[0]);
      return {
        id: s.id,
        date: s.sessionDate,
        studentId: s.customerId,
        studentName: nameById.get(s.customerId) || s.customerName || s.customerId,
        classId: '',
        className: '',
        status: s.checkInAt ? 'present' : 'absent',
        memo: s.memo || '',
        createdAt: s.createdAt || '',
        createdBy: '',
      } as AttendanceRecord;
    });
  }
  return offlineTenantFallback.getAttendance();
}

/** 내보내기용 청구/수납 장부 조회 (DB SSOT + 오프라인 폴백) */
export async function fetchTenantExportInvoices(
  organizationId?: string | null
): Promise<TuitionInvoice[]> {
  if (isSupabaseConfigured() && organizationId) {
    const client = getCoreClient();
    const { data, error } = await client
      .from('payments')
      .select('*')
      .eq('organization_id', organizationId);
    if (error) throw error;
    return (data ?? []).map((row) =>
      paymentRowToInvoice(row as Parameters<typeof paymentRowToInvoice>[0])
    );
  }
  return offlineTenantFallback.getInvoices();
}

/** 내보내기용 상담 기록 조회 (DB SSOT + 오프라인 폴백) */
export async function fetchTenantExportConsultations(
  organizationId?: string | null
): Promise<Consultation[]> {
  if (isSupabaseConfigured() && organizationId) {
    const client = getCoreClient();
    const { data, error } = await client
      .from('consultations')
      .select('*')
      .eq('organization_id', organizationId);
    if (error) throw error;
    return (data ?? []).map((row) =>
      consultationRowToApp(row as Parameters<typeof consultationRowToApp>[0])
    );
  }
  return offlineTenantFallback.getConsultations();
}
