const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 문자열이 표준 UUID(8-4-4-4-12 hex) 형식인지 검증한다. */
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

/** 유효한 UUID면 trim된 문자열을 반환하고, 아니면 null을 반환한다. */
export function toUuidOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
}

/** 유효한 UUID가 아니면 새 UUID를 생성해 반환한다. */
export function ensureUuid(value: unknown): string {
  return toUuidOrNull(value) ?? crypto.randomUUID();
}
