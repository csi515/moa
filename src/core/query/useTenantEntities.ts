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
  serviceRowToClass,
  staffRowToTeacher,
} from '@/services/adapters/sync/mappers';
import { notificationRowToApp } from '@/services/adapters/sync/mappers/notificationMappers';
import { todayIsoLocal } from '@/shared/utils/localDate';
import type { Student } from '@/types/customer';
import type { Teacher } from '@/types/teacher';
import type { ClassItem } from '@/types/classItem';
import type { AppNotification } from '@/core/notices/notificationTypes';

type TuitionInvoice = ReturnType<typeof paymentRowToInvoice>;
type Consultation = ReturnType<typeof consultationRowToApp>;

/**
 * 테넌트 단위 고객(원생) 목록 단일 조회 훅 (SSOT)
 * 온라인 Supabase 환경에서는 DB 실데이터를 조회하고, 비설정/오프라인 환경에서만 StorageService 폴백을 반환합니다.
 */
export function useTenantCustomers(organizationId?: string | null) {
  const refreshKey = useStorageRefresh();
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const query = useQuery({
    queryKey: createTenantQueryKey(organizationId, 'tenant_customers'),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<Student[] | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const { data, error } = await client
        .from('customers')
        .select('*')
        .eq('organization_id', organizationId)
        .abortSignal(signal);
      if (error || !Array.isArray(data)) return null;
      return data
        .filter((row) => isStudentCustomer((row as { metadata?: unknown }).metadata))
        .map((row) => customerRowToStudent(row as Parameters<typeof customerRowToStudent>[0]));
    },
  });

  const fallback = useMemo(() => {
    void refreshKey;
    return useRemote ? [] : offlineTenantFallback.getStudents();
  }, [useRemote, refreshKey]);

  return {
    data: query.data ?? fallback,
    isLoading: useRemote ? query.isLoading : false,
    refetch: query.refetch,
  };
}

/**
 * 테넌트 단위 직원/강사 목록 단일 조회 훅 (SSOT)
 */
export function useTenantStaff(organizationId?: string | null) {
  const refreshKey = useStorageRefresh();
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const query = useQuery({
    queryKey: createTenantQueryKey(organizationId, 'tenant_staff'),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<Teacher[] | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const { data, error } = await client
        .from('staff')
        .select('*')
        .eq('organization_id', organizationId)
        .abortSignal(signal);
      if (error || !Array.isArray(data)) return null;
      return data.map((row) => staffRowToTeacher(row as Parameters<typeof staffRowToTeacher>[0]));
    },
  });

  const fallback = useMemo(() => {
    void refreshKey;
    return useRemote ? [] : offlineTenantFallback.getTeachers();
  }, [useRemote, refreshKey]);

  return {
    data: query.data ?? fallback,
    isLoading: useRemote ? query.isLoading : false,
    refetch: query.refetch,
  };
}

/**
 * 테넌트 단위 반/수업(services) 목록 단일 조회 훅 (SSOT)
 */
export function useTenantClasses(organizationId?: string | null) {
  const refreshKey = useStorageRefresh();
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const query = useQuery({
    queryKey: createTenantQueryKey(organizationId, 'tenant_services'),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<ClassItem[] | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const { data, error } = await client
        .from('services')
        .select('*')
        .eq('organization_id', organizationId)
        .abortSignal(signal);
      if (error || !Array.isArray(data)) return null;
      return data.map((row) => serviceRowToClass(row as Parameters<typeof serviceRowToClass>[0]));
    },
  });

  const fallback = useMemo(() => {
    void refreshKey;
    return useRemote ? [] : offlineTenantFallback.getClasses();
  }, [useRemote, refreshKey]);

  return {
    data: query.data ?? fallback,
    isLoading: useRemote ? query.isLoading : false,
    refetch: query.refetch,
  };
}

/**
 * 테넌트 단위 청구/수납(payments) 목록 단일 조회 훅 (SSOT)
 */
export function useTenantInvoices(organizationId?: string | null) {
  const refreshKey = useStorageRefresh();
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const query = useQuery({
    queryKey: createTenantQueryKey(organizationId, 'tenant_invoices'),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<TuitionInvoice[] | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const { data, error } = await client
        .from('payments')
        .select('*')
        .eq('organization_id', organizationId)
        .abortSignal(signal);
      if (error || !Array.isArray(data)) return null;
      return data.map((row) =>
        paymentRowToInvoice(row as Parameters<typeof paymentRowToInvoice>[0])
      );
    },
  });

  const fallback = useMemo(() => {
    void refreshKey;
    return useRemote ? [] : offlineTenantFallback.getInvoices();
  }, [useRemote, refreshKey]);

  return {
    data: query.data ?? fallback,
    isLoading: useRemote ? query.isLoading : false,
    refetch: query.refetch,
  };
}

/**
 * 테넌트 단위 상담 기록(consultations) 목록 단일 조회 훅 (SSOT)
 */
export function useTenantConsultations(organizationId?: string | null) {
  const refreshKey = useStorageRefresh();
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const query = useQuery({
    queryKey: createTenantQueryKey(organizationId, 'tenant_consultations'),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<Consultation[] | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const { data, error } = await client
        .from('consultations')
        .select('*')
        .eq('organization_id', organizationId)
        .order('date', { ascending: false })
        .abortSignal(signal);
      if (error || !Array.isArray(data)) return null;
      return data.map((row) =>
        consultationRowToApp(row as Parameters<typeof consultationRowToApp>[0])
      );
    },
  });

  const fallback = useMemo(() => {
    void refreshKey;
    return useRemote ? [] : offlineTenantFallback.getConsultations();
  }, [useRemote, refreshKey]);

  return {
    data: query.data ?? fallback,
    isLoading: useRemote ? query.isLoading : false,
    refetch: query.refetch,
  };
}

/**
 * 테넌트 단위 당일 출입(attendance_sessions) 고유 인원 집계 훅 (SSOT)
 */
export function useTenantCheckedInCount(organizationId?: string | null, dateIso?: string) {
  const refreshKey = useStorageRefresh();
  const targetDate = dateIso || todayIsoLocal();
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const query = useQuery({
    queryKey: createTenantQueryKey(organizationId, 'tenant_checked_in_count', targetDate),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<number | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const { data, error } = await client
        .from('attendance_sessions')
        .select('customer_id, check_in_at')
        .eq('organization_id', organizationId)
        .eq('session_date', targetDate)
        .abortSignal(signal);
      if (error || !Array.isArray(data)) return null;
      return new Set(
        data
          .filter((row) => Boolean((row as { check_in_at?: string | null }).check_in_at))
          .map((row) => (row as { customer_id: string }).customer_id)
      ).size;
    },
  });

  const fallback = useMemo(() => {
    void refreshKey;
    if (useRemote) return 0;
    const sessions = offlineTenantFallback.getAttendanceSessions().filter(
      (session) => session.sessionDate === targetDate
    );
    return new Set(
      sessions.filter((session) => session.checkInAt).map((session) => session.customerId)
    ).size;
  }, [useRemote, refreshKey, targetDate]);

  return {
    data: query.data ?? fallback,
    isLoading: useRemote ? query.isLoading : false,
    refetch: query.refetch,
  };
}

export interface TenantPagedOptions {
  page?: number;
  pageSize?: number;
}

export interface TenantPagedResult<T> {
  data: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  isLoading: boolean;
  refetch: () => unknown;
}

export function computePageRange(page = 1, pageSize = 50) {
  const safePageSize = Math.max(1, Math.min(200, Math.floor(pageSize)));
  const safePage = Math.max(1, Math.floor(page));
  const from = (safePage - 1) * safePageSize;
  const to = from + safePageSize - 1;
  return { page: safePage, pageSize: safePageSize, from, to };
}

export function slicePagedFallback<T>(items: T[], page = 1, pageSize = 50) {
  const range = computePageRange(page, pageSize);
  const totalCount = items.length;
  return {
    rows: items.slice(range.from, range.to + 1),
    totalCount,
    page: range.page,
    pageSize: range.pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / range.pageSize)),
  };
}

/**
 * 대용량 청구/수납(payments) 서버 페이지네이션 조회 훅 (.range + exact count)
 */
export function useTenantPagedInvoices(
  organizationId?: string | null,
  options?: TenantPagedOptions
): TenantPagedResult<TuitionInvoice> {
  const refreshKey = useStorageRefresh();
  const range = computePageRange(options?.page, options?.pageSize);
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const query = useQuery({
    queryKey: createTenantQueryKey(
      organizationId,
      'tenant_invoices_paged',
      String(range.page),
      String(range.pageSize)
    ),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<{ rows: TuitionInvoice[]; totalCount: number } | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const { data, count, error } = await client
        .from('payments')
        .select('*', { count: 'exact' })
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false })
        .range(range.from, range.to)
        .abortSignal(signal);
      if (error || !Array.isArray(data)) return null;
      return {
        rows: data.map((row) =>
          paymentRowToInvoice(row as Parameters<typeof paymentRowToInvoice>[0])
        ),
        totalCount: count ?? data.length,
      };
    },
  });

  const fallback = useMemo(() => {
    void refreshKey;
    return slicePagedFallback<TuitionInvoice>(
      useRemote ? [] : offlineTenantFallback.getInvoices(),
      range.page,
      range.pageSize
    );
  }, [useRemote, refreshKey, range.page, range.pageSize]);

  const totalCount = query.data ? query.data.totalCount : fallback.totalCount;
  const totalPages = Math.max(1, Math.ceil(totalCount / range.pageSize));

  return {
    data: query.data ? query.data.rows : fallback.rows,
    totalCount,
    page: range.page,
    pageSize: range.pageSize,
    totalPages,
    isLoading: useRemote ? query.isLoading : false,
    refetch: query.refetch,
  };
}

/**
 * 대용량 상담 기록(consultations) 서버 페이지네이션 조회 훅 (.range + exact count)
 */
export function useTenantPagedConsultations(
  organizationId?: string | null,
  options?: TenantPagedOptions
): TenantPagedResult<Consultation> {
  const refreshKey = useStorageRefresh();
  const range = computePageRange(options?.page, options?.pageSize);
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const query = useQuery({
    queryKey: createTenantQueryKey(
      organizationId,
      'tenant_consultations_paged',
      String(range.page),
      String(range.pageSize)
    ),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<{ rows: Consultation[]; totalCount: number } | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const { data, count, error } = await client
        .from('consultations')
        .select('*', { count: 'exact' })
        .eq('organization_id', organizationId)
        .order('date', { ascending: false })
        .range(range.from, range.to)
        .abortSignal(signal);
      if (error || !Array.isArray(data)) return null;
      return {
        rows: data.map((row) =>
          consultationRowToApp(row as Parameters<typeof consultationRowToApp>[0])
        ),
        totalCount: count ?? data.length,
      };
    },
  });

  const fallback = useMemo(() => {
    void refreshKey;
    return slicePagedFallback<Consultation>(
      useRemote ? [] : offlineTenantFallback.getConsultations(),
      range.page,
      range.pageSize
    );
  }, [useRemote, refreshKey, range.page, range.pageSize]);

  const totalCount = query.data ? query.data.totalCount : fallback.totalCount;
  const totalPages = Math.max(1, Math.ceil(totalCount / range.pageSize));

  return {
    data: query.data ? query.data.rows : fallback.rows,
    totalCount,
    page: range.page,
    pageSize: range.pageSize,
    totalPages,
    isLoading: useRemote ? query.isLoading : false,
    refetch: query.refetch,
  };
}

/**
 * 테넌트 단위 공지/알림(notifications) 목록 단일 조회 훅 (SSOT)
 */
export function useTenantNotifications(organizationId?: string | null) {
  const refreshKey = useStorageRefresh();
  const useRemote = isSupabaseConfigured() && Boolean(organizationId);

  const query = useQuery({
    queryKey: createTenantQueryKey(organizationId, 'tenant_notifications'),
    enabled: useRemote,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<AppNotification[] | null> => {
      if (!organizationId) return null;
      const client = getCoreClient();
      const { data, error } = await client
        .from('notifications')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false })
        .abortSignal(signal);
      if (error || !Array.isArray(data)) return null;
      return data.map((row) =>
        notificationRowToApp(row as Parameters<typeof notificationRowToApp>[0])
      );
    },
  });

  const fallback = useMemo(() => {
    void refreshKey;
    return useRemote ? [] : offlineTenantFallback.getNotifications();
  }, [useRemote, refreshKey]);

  return {
    data: query.data ?? fallback,
    isLoading: useRemote ? query.isLoading : false,
    refetch: query.refetch,
  };
}
