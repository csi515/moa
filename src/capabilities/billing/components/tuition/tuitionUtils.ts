import { yearMonthLocal, lastDayOfYearMonth } from '@/shared/utils/localDate';

/** YYYY-MM 형식의 현재 월 */
export function getCurrentYearMonth(): string {
  return yearMonthLocal();
}

/** 청구월 + 납부일 → dueDate (YYYY-MM-DD, 해당 월 말일 기준 클램핑) */
export function defaultDueDateForMonth(yearMonth: string, paymentDay = 10): string {
  const maxDay = lastDayOfYearMonth(yearMonth);
  const safeDay = Math.min(maxDay, Math.max(1, Math.floor(paymentDay || 10)));
  return `${yearMonth}-${String(safeDay).padStart(2, '0')}`;
}

/** YYYY-MM → "2026년 8월" */
export function formatYearMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-');
  if (!y || !m) return yearMonth;
  return `${y}년 ${parseInt(m, 10)}월`;
}
