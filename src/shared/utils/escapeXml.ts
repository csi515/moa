/**
 * XML/SVG/HTML 문자열 보간 시 XSS/태그 탈출을 방지하기 위한 이스케이프 유틸리티.
 */
export function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
