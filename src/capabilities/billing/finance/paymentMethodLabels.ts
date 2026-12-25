import type { PaymentMethod } from './paymentMethod';
import {
  PAYMENT_METHOD_OPTIONS as SHARED_PAYMENT_METHOD_OPTIONS,
  ONSITE_PAYMENT_METHOD_OPTIONS as SHARED_ONSITE_PAYMENT_METHOD_OPTIONS,
  formatPaymentMethodLabel,
  formatBankAccountText,
} from '@/shared/billing/paymentMethodLabels';

/** 수기 수납·수입 공통 결제수단 라벨 */
export const PAYMENT_METHOD_OPTIONS: { id: PaymentMethod; label: string }[] =
  SHARED_PAYMENT_METHOD_OPTIONS.map((o) => ({ id: o.id as PaymentMethod, label: o.label }));

/** 원장 수기 완납 모달 기본 4종 */
export const ONSITE_PAYMENT_METHOD_OPTIONS: { id: PaymentMethod; label: string }[] =
  SHARED_ONSITE_PAYMENT_METHOD_OPTIONS.map((o) => ({ id: o.id as PaymentMethod, label: o.label }));

export { formatPaymentMethodLabel, formatBankAccountText };

/** 학부모에게 노출 가능한 발송된 청구서 (레거시 sentAt 없음 = 발송됨) */
export function isInvoiceVisibleToParent(invoice: {
  sentAt?: string | null;
  invoiceSent?: boolean;
}): boolean {
  if (invoice.invoiceSent === false) return false;
  if (invoice.invoiceSent === true) return true;
  if (invoice.sentAt) return true;
  // 레거시: 발송 플래그 없으면 기존처럼 노출
  return invoice.invoiceSent === undefined && invoice.sentAt === undefined;
}
