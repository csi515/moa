import React, { useMemo } from 'react';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { rosterStorage } from '@/capabilities/roster/infrastructure/rosterStorage';
import { billingStorage } from '@/capabilities/billing/infrastructure/billingStorage';
import {
  FamilyBundleBillingView,
  type PianoStudentSummary,
} from '@/capabilities/billing_invoicing';

/**
 * 피아노 업종 가족·형제 묶음 관리 및 일괄 수납 뷰
 * - 공통 FamilyBundleBillingView(billing_invoicing Capability)에 rosterStorage·billingStorage 어댑터 주입
 */
export const PianoFamilyManagementView: React.FC = () => {
  const deps = useMemo(
    () => ({
      getCustomers: (): PianoStudentSummary[] =>
        rosterStorage.getStudents().map((s) => ({
          id: s.id,
          name: s.name,
          studentNumber: s.studentNumber,
          grade: s.grade,
          phone: s.phone,
          parentPhone: s.parentPhone,
          parentName: s.parentName,
          tuitionFee: s.tuitionFee || 0,
          status: s.status,
        })),
      getInvoices: () => billingStorage.getInvoices(),
      saveInvoice: (inv: ReturnType<typeof billingStorage.getInvoices>[number]) =>
        billingStorage.saveInvoice(inv),
      recordPayment: (
        invoiceId: string,
        amount: number,
        method: string,
        memo: string,
        paidDate: string
      ) =>
        billingStorage.recordPayment(
          invoiceId,
          amount,
          method as Parameters<typeof billingStorage.recordPayment>[2],
          memo,
          paidDate
        ),
    }),
    []
  );

  return (
    <div className={DESKTOP_CONTAINERS.wide}>
      <FamilyBundleBillingView deps={deps} />
    </div>
  );
};
