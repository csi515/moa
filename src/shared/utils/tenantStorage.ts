import { resolveStorageKey } from '@/services/adapters/storageContext';

/**
 * 멀티테넌트 로컬스토리지 키 격리 유틸리티
 *
 * 조직 ID(organizationId)가 존재할 경우 `${baseKey}_${organizationId}` 형태로 키를 변환하여
 * 동일 브라우저 환경에서 테넌트 간 로컬 캐시/목업 데이터 침범을 원천 차단합니다.
 */
export function getTenantStorageKey(baseKey: string): string {
  try {
    return resolveStorageKey(baseKey);
  } catch {
    return baseKey;
  }
}

export interface ReadTenantJsonOptions {
  /** 레거시(비격리) 키에 데이터가 있으면 현재 키로 자동 이관 */
  migrateLegacy?: boolean;
  /** 레거시 키를 명시적으로 지정할 때 사용 (기본: baseKey) */
  legacyKey?: string;
  /** 파싱된 값의 타입/구조 검증기 */
  validate?: (parsed: unknown) => boolean;
}

/**
 * 이미 해석된 storageKey로부터 JSON을 안전하게 읽는다.
 */
export function readResolvedJson<T>(
  resolvedKey: string,
  fallback: T,
  options?: ReadTenantJsonOptions
): T {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    let raw = window.localStorage.getItem(resolvedKey);
    const legacyKey = options?.legacyKey;
    if (!raw && options?.migrateLegacy && legacyKey && resolvedKey !== legacyKey) {
      raw = window.localStorage.getItem(legacyKey);
      if (raw) {
        window.localStorage.setItem(resolvedKey, raw);
      }
    }
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (options?.validate && !options.validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

/**
 * 이미 해석된 storageKey에 JSON을 안전하게 저장한다.
 */
export function writeResolvedJson<T>(resolvedKey: string, value: T): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(resolvedKey, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * 테넌트 격리된 localStorage 키에서 JSON을 안전하게 읽는다.
 */
export function readTenantJson<T>(
  baseKey: string,
  fallback: T,
  options?: ReadTenantJsonOptions
): T {
  return readResolvedJson(getTenantStorageKey(baseKey), fallback, {
    ...options,
    legacyKey: options?.legacyKey ?? baseKey,
  });
}

/**
 * 테넌트 격리된 localStorage 키에 JSON을 안전하게 저장한다.
 */
export function writeTenantJson<T>(baseKey: string, value: T): boolean {
  return writeResolvedJson(getTenantStorageKey(baseKey), value);
}
