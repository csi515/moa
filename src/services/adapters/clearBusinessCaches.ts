/**
 * 로그아웃 시 조직 업무 local cache / offline queue / IndexedDB 삭제.
 * DB·membership·device-only 상태(PWA/온보딩/기기 UI)는 건드리지 않는다.
 */
import { clearAllOfflineQueues } from '@/capabilities/attendance/offline/attendanceOfflineQueue';
import { clearLegacyOfflineAttendanceDb } from '@/core/attendance/offlineAttendanceQueue';
import { isBusinessCacheKey } from './storageKeys';

const EXTRA_BUSINESS_CACHE_PREFIXES = [
  'ledger_simple_',
  'moa_billing_invoices',
  'moa_current_location_id',
  'moa_admin_audit_logs',
  'moa_loyalty_stamps_',
] as const;

export function isExtendedBusinessCacheKey(key: string): boolean {
  if (isBusinessCacheKey(key)) return true;
  return EXTRA_BUSINESS_CACHE_PREFIXES.some(
    (prefix) => key === prefix || key.startsWith(prefix)
  );
}

function listLocalStorageKeys(): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key) keys.push(key);
    }
  } catch {
    return keys;
  }
  return keys;
}

/** 모든 조직의 업무 스냅샷 + pending mutation + sync outbox + IndexedDB 오프라인 큐 정리 */
export function clearBusinessCachesOnSignOut(): void {
  for (const key of listLocalStorageKeys()) {
    if (!isExtendedBusinessCacheKey(key)) continue;
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error(`Failed to remove business cache ${key}:`, error);
    }
  }
  void clearAllOfflineQueues();
  void clearLegacyOfflineAttendanceDb();
}
