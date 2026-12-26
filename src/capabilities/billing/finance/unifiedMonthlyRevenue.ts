import type { TuitionInvoice } from '@/capabilities/billing/finance/billingLedgerTypes';
import type { IncomeEntry } from '@/capabilities/billing/finance/types';
import { hasOutstandingBalance } from '@/domain/billing/invoiceFilterPredicate';

export interface UnifiedTextbookSaleLike {
  studentId: string;
  saleDate?: string;
  status?: string;
  totalAmount: number;
  paidAmount: number;
  unpaidAmount: number;
}

export interface UnifiedMonthlyRevenueSummary {
  month: string;
  /** 청구서 수납액 (월회비 등) */
  tuitionPaid: number;
  /** 교재 판매 수납액 */
  textbookPaid: number;
  /** 회차권 발급 수납액 (IncomeEntry sourceType='session_pass') */
  sessionPassPaid: number;
  /** 기타(수동·예약·상품 등) 수입 합계 */
  otherIncomeTotal: number;
  /** 통합 수납 완료액 (월회비 + 교재 + 회차권) */
  totalCollected: number;
  /** 통합 총 청구액 (이중 합산 제외된 교재 포함 + 회차권) */
  totalBilled: number;
  /** 통합 미납액 */
  totalUnpaid: number;
  /** 수납률 (%) */
  collectionRate: number;
  /** 미납 원생 수 */
  unpaidCount: number;
  /** 월 청구서 건수 */
  totalCount: number;
}

/**
 * 월간 수납(월회비 청구서 · 교재 판매 · 회차권 발급) 및 기타 수입을
 * 단일 기준으로 집계하는 순수 헬퍼.
 * 수강료 수납 KPI와 사업장 수입 장부 간의 집계 불일치를 방지합니다.
 */
export function calculateUnifiedMonthlyRevenue(params: {
  month: string;
  invoices: TuitionInvoice[];
  textbookSales: UnifiedTextbookSaleLike[];
  incomeEntries: IncomeEntry[];
}): UnifiedMonthlyRevenueSummary {
  const { month, invoices, textbookSales, incomeEntries } = params;

  const monthInvoices = invoices.filter(
    (i) => i.yearMonth === month && i.status !== 'cancelled'
  );
  const monthSales = textbookSales.filter(
    (s) => s.saleDate?.startsWith(month) && String(s.status) !== 'refunded'
  );
  const monthIncome = incomeEntries.filter(
    (e) => typeof e?.date === 'string' && e.date.startsWith(month)
  );

  const invoiceBilled = monthInvoices.reduce((sum, i) => sum + (Number(i.totalAmount) || 0), 0);
  const invoicePaid = monthInvoices.reduce((sum, i) => sum + (Number(i.paidAmount) || 0), 0);
  const invoiceUnpaid = monthInvoices.reduce((sum, i) => sum + (Number(i.unpaidAmount) || 0), 0);

  // invoice.textbookFee로 이미 청구서에 합산된 건은 제외해 이중 합산 방지
  const invoicedTextbookSum = monthInvoices.reduce(
    (sum, i) => sum + (Number(i.textbookFee) || 0),
    0
  );
  const salesBilled = Math.max(
    0,
    monthSales.reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0) - invoicedTextbookSum
  );
  const textbookPaid = monthSales.reduce((sum, s) => sum + (Number(s.paidAmount) || 0), 0);
  const salesUnpaid = monthSales.reduce((sum, s) => sum + (Number(s.unpaidAmount) || 0), 0);

  const sessionPassPaid = monthIncome
    .filter((e) => e.sourceType === 'session_pass')
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const otherIncomeTotal = monthIncome
    .filter(
      (e) =>
        e.sourceType !== 'tuition' &&
        e.sourceType !== 'textbook' &&
        e.sourceType !== 'session_pass'
    )
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const totalBilled = invoiceBilled + salesBilled + sessionPassPaid;
  const totalCollected = invoicePaid + textbookPaid + sessionPassPaid;
  const totalUnpaid = invoiceUnpaid + salesUnpaid;
  const collectionRate =
    totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  const unpaidStudentIds = new Set<string>([
    ...monthInvoices.filter(hasOutstandingBalance).map((i) => i.studentId),
    ...monthSales.filter((s) => (Number(s.unpaidAmount) || 0) > 0).map((s) => s.studentId),
  ]);

  return {
    month,
    tuitionPaid: invoicePaid,
    textbookPaid,
    sessionPassPaid,
    otherIncomeTotal,
    totalCollected,
    totalBilled,
    totalUnpaid,
    collectionRate,
    unpaidCount: unpaidStudentIds.size,
    totalCount: monthInvoices.length,
  };
}
