import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AcademyEvent } from '@/core/events/eventTypes';
import type { TuitionInvoice } from '../finance/billingLedgerTypes';
import {
  collectPaidRecitalEventIds,
  collectPendingRecitalFees,
} from './invoiceExtras';

describe('invoiceExtras recital fee double-billing guards', () => {
  it('collectPaidRecitalEventIds extracts only matching student recital income entries', () => {
    const paid = collectPaidRecitalEventIds(
      [
        { sourceType: 'recital', sourceId: 'ev-1:stu-1' },
        { sourceType: 'recital', sourceId: 'ev-2:stu-2' },
        { sourceType: 'manual', sourceId: 'ev-3:stu-1' },
        { sourceType: 'recital', sourceId: undefined },
        { sourceType: 'tuition', sourceId: 'ev-4:stu-1' },
      ],
      'stu-1'
    );
    assert.deepEqual([...paid], ['ev-1']);
  });

  it('collectPendingRecitalFees excludes zero-fee, already-billed, and already-paid events', () => {
    const events: AcademyEvent[] = [
      {
        id: 'ev-free',
        title: '무료 원내 발표회',
        startDate: '2027-03-10',
        type: 'concert',
        participantIds: ['stu-1'],
        participationFee: 0,
      },
      {
        id: 'ev-billed',
        title: '이미 청구된 콩쿠르',
        startDate: '2027-03-15',
        type: 'competition',
        participantIds: ['stu-1'],
        participationFee: 50000,
      },
      {
        id: 'ev-paid',
        title: '통합결제 납부 완료 콩쿠르',
        startDate: '2027-03-20',
        type: 'competition',
        participantIds: ['stu-1'],
        participationFee: 60000,
      },
      {
        id: 'ev-pending',
        title: '봄 정기 연주회',
        startDate: '2027-03-25',
        type: 'concert',
        participantIds: ['stu-1'],
        participationFee: 30000,
      },
      {
        id: 'ev-other-month',
        title: '4월 콩쿠르',
        startDate: '2027-04-05',
        type: 'competition',
        participantIds: ['stu-1'],
        participationFee: 40000,
      },
      {
        id: 'ev-other-student',
        title: '타 원생 행사',
        startDate: '2027-03-28',
        type: 'concert',
        participantIds: ['stu-2'],
        participationFee: 30000,
      },
    ];

    const existingInvoices = [
      {
        id: 'inv-1',
        studentId: 'stu-1',
        linkedExtraItems: [{ id: 'ev-billed', label: '이미 청구된 콩쿠르', amount: 50000, sourceType: 'recital' }],
      },
    ] as TuitionInvoice[];

    const paidEventIds = collectPaidRecitalEventIds(
      [{ sourceType: 'recital', sourceId: 'ev-paid:stu-1' }],
      'stu-1'
    );

    const items = collectPendingRecitalFees({
      events,
      studentId: 'stu-1',
      yearMonth: '2027-03',
      existingInvoices,
      paidEventIds,
    });

    assert.deepEqual(items, [
      {
        id: 'ev-pending',
        label: '봄 정기 연주회',
        amount: 30000,
        sourceType: 'recital',
      },
    ]);
  });
});
