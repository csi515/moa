import { StorageService } from '@/services/storage';
import type { AttendanceRecord, AttendanceSession } from '@/shared/attendance/types';
import type { ClassItem } from '@/types/classItem';
import type { AppNotification } from '@/core/notices/notificationTypes';
import type { Consultation } from '@/types';
import type { Student } from '@/types/customer';
import type { Teacher } from '@/types/teacher';
import type { TuitionInvoice } from '@/capabilities/billing/finance/billingLedgerTypes';

/**
 * 오프라인·데모 환경(`!isSupabaseConfigured()` 또는 미선택 조직) 전용 폴백 조회기.
 * 온라인 모드에서는 `useTenantEntities` / `useTenantExportData`가 Supabase DB를 직접 조회한다.
 */
export const offlineTenantFallback = {
  getStudents(): Student[] {
    return StorageService.getStudents();
  },
  getTeachers(): Teacher[] {
    return StorageService.getTeachers();
  },
  getClasses(): ClassItem[] {
    return StorageService.getClasses();
  },
  getInvoices(): TuitionInvoice[] {
    return StorageService.getInvoices();
  },
  getConsultations(): Consultation[] {
    return StorageService.getConsultations();
  },
  getAttendanceSessions(): AttendanceSession[] {
    return StorageService.getAttendanceSessions();
  },
  getAttendance(): AttendanceRecord[] {
    return StorageService.getAttendance();
  },
  getNotifications(): AppNotification[] {
    return StorageService.getNotifications();
  },
};
