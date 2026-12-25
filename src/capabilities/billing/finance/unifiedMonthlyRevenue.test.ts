import assert from 'node:assert/strict';
import { calculateUnifiedMonthlyRevenue, type UnifiedTextbookSaleLike } from './unifiedMonthlyRevenue';
import type { TuitionInvoice } from './billingLedgerTypes';
import type { IncomeEntry } from './types';

function testUnifiedMonthlyRevenueSumsTuitionTextbookAndSessionPass() {
  const invoices = [
    {
      id: 'inv-1',
      studentId: 'stu-1',
      yearMonth: '2026-12',
      status: 'partial',
      totalAmount: 200000,
      paidAmount: 150000,
      unpaidAmount: 50000,
      textbookFee: 20000,
    },
    {
      id: 'inv-cancelled',
      studentId: 'stu-2',
      yearMonth: '2026-12',
      status: 'cancelled',
      totalAmount: 180000,
      paidAmount: 0,
      unpaidAmount: 180000,
    },
  ] as TuitionInvoice[];

  const textbookSales = [
    {
      id: 'sale-1',
      studentId: 'stu-1',
      saleDate: '2026-12-10',
      status: 'paid',
      totalAmount: 20000,
      paidAmount: 20000,
      unpaidAmount: 0,
    },
    {
      id: 'sale-2',
      studentId: 'stu-3',
      saleDate: '2026-12-11',
      status: 'unpaid',
      totalAmount: 15000,
      paidAmount: 0,
      unpaidAmount: 15000,
    },
  ] as UnifiedTextbookSaleLike[];

  const incomeEntries = [
    {
      id: 'inc-pass',
      date: '2026-12-15',
      amount: 120000,
      sourceType: 'session_pass',
      category: 'session',
      description: '회차권 10회',
    },
    {
      id: 'inc-other',
      date: '2026-12-16',
      amount: 30000,
      sourceType: 'booking',
      category: 'session',
      description: '연습실 대여',
    },
  ] as IncomeEntry[];

  const res = calculateUnifiedMonthlyRevenue({
    month: '2026-12',
    invoices,
    textbookSales,
    incomeEntries,
  });

  assert.equal(res.tuitionPaid, 150000);
  assert.equal(res.textbookPaid, 20000);
  assert.equal(res.sessionPassPaid, 120000);
  assert.equal(res.otherIncomeTotal, 30000);
  assert.equal(res.totalCollected, 290000);
  assert.equal(res.totalBilled, 335000); // 200000 + (35000 - 20000) + 120000
  assert.equal(res.totalUnpaid, 65000); // 50000 + 15000
  assert.equal(res.unpaidCount, 2); // stu-1, stu-3
  assert.equal(res.totalCount, 1);
}

testUnifiedMonthlyRevenueSumsTuitionTextbookAndSessionPass();
console.log('unifiedMonthlyRevenue tests passed');
