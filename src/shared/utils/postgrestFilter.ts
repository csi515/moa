/**
 * PostgREST `.or()` / `.ilike()` 필터 문자열에 사용자 입력을 삽입할 때
 * 필터 제어 문자(`,`, `(`, `)`) 및 와일드카드(`\`, `%`, `_`)를 정제한다.
 */
export function sanitizePostgrestLike(raw: string): string {
  return raw
    .replace(/[,()]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .trim();
}
