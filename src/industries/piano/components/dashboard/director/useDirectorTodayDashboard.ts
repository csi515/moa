import { useMemo } from 'react';
import { StorageService } from '@/services/storage';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useOptionalOrganization } from '@/core/organizations/OrganizationProvider';
import { useTenantCustomers, useTenantInvoices } from '@/core/query/useTenantEntities';
import type { ClassItem } from '@/types/classItem';
import type { Student } from '@/types/customer';
import type { TuitionInvoice } from '@/capabilities/billing/finance/billingLedgerTypes';

export interface DirectorTodayData {
  /** 스토리지 + 온라인 DB 단일 원천(SSOT) 병합 데이터 */
  stats: ReturnType<typeof StorageService.getDashboardStats>;
  students: Student[];
  todayClasses: ClassItem[];
  unpaidInvoices: TuitionInvoice[];
  unpaidStudentCount: number;
  unpaidTotal: number;
  makeupPendingCount: number;
}

/** 원장 홈 — 온라인 시 공통 SSOT 훅(customers, payments) 우선 조회 */
export function useDirectorTodayDashboard(): DirectorTodayData {
  const refreshKey = useStorageRefresh();
  const orgContext = useOptionalOrganization();
  const orgId = orgContext?.currentOrganization?.id;
  const useRemote = isSupabaseConfigured() && Boolean(orgId);

  const customersQuery = useTenantCustomers(orgId);
  const invoicesQuery = useTenantInvoices(orgId);

  /** 스토리지 파생 — refreshKey당 1회 읽기 */
  const storage = useMemo(() => {
    void refreshKey;
    const stats = StorageService.getDashboardStats();
    const students = StorageService.getStudents();
    const unpaidInvoices = StorageService.getUnpaidInvoices().filter(
      (inv) => inv.unpaidAmount > 0
    );
    const unpaidStats = StorageService.getUnifiedUnpaidStats();
    const makeupPendingCount = StorageService.getMakeupItems().filter(
      (item) => item.status === 'pending'
    ).length;
    const todayClasses = [...(stats.todayClasses as ClassItem[])].sort((a, b) =>
      (a.startTime || '').localeCompare(b.startTime || '')
    );
    return {
      stats,
      students,
      unpaidInvoices,
      unpaidStudentCount: unpaidStats.studentCount ?? stats.unpaidStudentsCount,
      unpaidTotal: unpaidStats.grandTotal ?? stats.totalUnpaidThisMonth,
      makeupPendingCount,
      todayClasses,
    };
  }, [refreshKey]);

  return useMemo(() => {
    if (!useRemote || customersQuery.isLoading || invoicesQuery.isLoading) {
      return storage;
    }
    const remoteStudents = customersQuery.data;
    const unpaidInvoices = invoicesQuery.data.filter(
      (inv) => inv.status !== 'paid' && inv.unpaidAmount > 0
    );
    const unpaidStudentCount = new Set(unpaidInvoices.map((inv) => inv.studentId)).size;
    const unpaidTotal = unpaidInvoices.reduce((sum, inv) => sum + inv.unpaidAmount, 0);
    const activeStudents = remoteStudents.filter((s) => s.status === 'active').length;
    return {
      ...storage,
      stats: {
        ...storage.stats,
        activeStudents,
        unpaidStudentsCount: unpaidStudentCount,
        totalUnpaidThisMonth: unpaidTotal,
      },
      students: remoteStudents,
      unpaidInvoices,
      unpaidStudentCount,
      unpaidTotal,
    };
  }, [storage, useRemote, customersQuery.isLoading, customersQuery.data, invoicesQuery.isLoading, invoicesQuery.data]);
}
