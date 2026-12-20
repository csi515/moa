import type { ReactNode } from 'react';

export interface CombinedPaymentModalPortProps {
  student: { id: string; name: string };
  yearMonth: string;
  initialInvoiceId?: string;
  onSuccess: () => void;
  onClose: () => void;
}

let combinedPaymentModalRenderer: ((props: CombinedPaymentModalPortProps) => ReactNode) | null = null;

export function registerCombinedPaymentModal(
  renderer: (props: CombinedPaymentModalPortProps) => ReactNode,
): void {
  combinedPaymentModalRenderer = renderer;
}

export function renderCombinedPaymentModal(props: CombinedPaymentModalPortProps): ReactNode {
  return combinedPaymentModalRenderer?.(props) ?? null;
}
