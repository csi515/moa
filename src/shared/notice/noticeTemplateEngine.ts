/**
 * Zero-cost clipboard-ready notice template engine (industry-agnostic).
 * Promotes variable interpolation out of event_contest_hub so any preset
 * (piano, rotation_dating, pilates, beauty, etc.) shares one pure utility.
 */

export type NoticeTemplateVariables = Record<string, string | number | null | undefined>;

/**
 * Format a KRW integer amount for notice copy ('무료' when zero or negative).
 */
export function formatKoreanWonLabel(amount?: number | null): string {
  const safe = Math.max(0, Math.round(Number(amount ?? 0)));
  if (safe === 0) return '무료';
  return `${safe.toLocaleString('ko-KR')}원`;
}

/**
 * Replace `{{key}}` placeholders with provided variable values.
 * Missing/nullish values are replaced with an empty string so raw tokens never leak to end users.
 */
export function renderNoticeTemplate(
  template: string,
  variables: NoticeTemplateVariables
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const raw = variables[key];
    if (raw === null || raw === undefined) return '';
    return String(raw);
  });
}

/**
 * Render line templates, dropping lines explicitly marked `null`/`false`/`undefined`
 * and interpolating `{{key}}` placeholders on every remaining line.
 */
export function renderNoticeLines(
  lines: ReadonlyArray<string | null | undefined | false>,
  variables: NoticeTemplateVariables
): string {
  return lines
    .filter((line): line is string => typeof line === 'string')
    .map((line) => renderNoticeTemplate(line, variables))
    .join('\n');
}
