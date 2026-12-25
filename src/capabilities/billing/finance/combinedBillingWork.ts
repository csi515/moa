import type { Student } from '@/types/customer';
import type { TuitionInvoice } from './billingLedgerTypes';
import {
  countMonthlyTuitionWorkStatuses,
  filterMonthlyTuitionWorkStudents,
  findMonthlyTuitionInvoice,
  type MonthlyTuitionWorkFilter,
} from './monthlyTuitionStatus';

/**
 * 원생별 수납 목록 + 상태별 카운트 단일 원천(SSOT).
 * - 월회비 대상 원생(monthlyTuitionStatus) + 해당 월 청구서가 발행된 회차권 원생을 함께 집계해
 *   상단 필터 배지 숫자와 테이블 행을 100% 일치시킨다.
 */
export function buildCombinedBillingWorkData<
  T extends Pick<Student, 'id' | 'name' | 'billingMode'> & { status?: string },
>(
  students: T[],
  invoices: TuitionInvoice[],
  yearMonth: string,
  options: { statusFilter?: MonthlyTuitionWorkFilter; searchQuery?: string } = {}
): {
  students: T[];
  counts: Record<MonthlyTuitionWorkFilter, number>;
} {
  const statusFilter = options.statusFilter ?? 'all';
  const query = options.searchQuery?.trim().toLowerCase() ?? '';

  const counts = {
    ...countMonthlyTuitionWorkStatuses(students, invoices, yearMonth),
  };

  const sessionPassMatches: T[] = [];
  for (const st of students) {
    if (st.billingMode !== 'session_pass') continue;
    const inv = findMonthlyTuitionInvoice(invoices, st.id, yearMonth);
    if (!inv) continue;
    const unpaid = Number(inv.unpaidAmount);
    const status: 'paid' | 'unpaid' =
      Number.isFinite(unpaid) && unpaid <= 0 ? 'paid' : 'unpaid';

    counts.all += 1;
    counts[status] += 1;

    if (statusFilter !== 'all' && status !== statusFilter) continue;
    if (query && !st.name.toLowerCase().includes(query)) continue;
    sessionPassMatches.push(st);
  }

  const baseStudents = filterMonthlyTuitionWorkStudents(students, invoices, yearMonth, {
    statusFilter,
    searchQuery: options.searchQuery,
  });

  return {
    students: sessionPassMatches.length > 0 ? [...baseStudents, ...sessionPassMatches] : baseStudents,
    counts,
  };
}
