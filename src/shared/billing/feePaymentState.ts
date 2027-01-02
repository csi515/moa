/**
 * Shared 3-state fee payment status model (industry-agnostic).
 * Priority: ledger_paid > manual_paid > unpaid
 * Promoted from event_contest_hub so all event/party/program presets render honest payment states.
 */

export type FeePaymentState = 'ledger_paid' | 'manual_paid' | 'unpaid';

export const FEE_PAYMENT_STATE_META: Record<
  FeePaymentState,
  { label: string; status: 'success' | 'info' | 'warning' }
> = {
  ledger_paid: { label: '원장 확인', status: 'success' },
  manual_paid: { label: '수동 확인', status: 'info' },
  unpaid: { label: '미납', status: 'warning' },
};

/** Resolve honest 3-state fee payment status (원장 확인 > 수동 확인 > 미납). */
export function resolveFeePaymentState(params: {
  ledgerPaid: boolean;
  feePaidManual: boolean;
}): FeePaymentState {
  if (params.ledgerPaid) return 'ledger_paid';
  if (params.feePaidManual) return 'manual_paid';
  return 'unpaid';
}
