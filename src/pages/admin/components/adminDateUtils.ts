/**
 * 슈퍼 어드민 관제 콘솔용 날짜·역할 표시 유틸리티
 */

export function formatRelativeTimeKo(iso: string | null | undefined): string {
  if (!iso) return '기록 없음';
  const ts = new Date(iso).getTime();
  if (isNaN(ts)) return '기록 없음';

  const diffMs = Date.now() - ts;
  if (diffMs < 60_000) return '방금 전';
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay}일 전`;
  const diffMonth = Math.floor(diffDay / 30);
  return `${diffMonth}개월 전`;
}

export function formatDateTimeKo(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '-';
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export function formatRoleLabelKo(role: string): string {
  switch (role) {
    case 'owner':
      return '원장/대표';
    case 'admin':
      return '관리자';
    case 'staff':
      return '직원/강사';
    case 'parent':
      return '학부모';
    case 'customer':
      return '고객/회원';
    default:
      return role || '멤버';
  }
}
