/** 수기 수납·수입 공통 결제수단 라벨 (아키텍처 경계 준수용 shared 포트) */
export const PAYMENT_METHOD_OPTIONS = [
  { id: 'local_currency', label: '지역사랑상품권' },
  { id: 'onsite_card', label: '현장 카드결제' },
  { id: 'transfer', label: '계좌이체' },
  { id: 'cash', label: '현금' },
  { id: 'card', label: '신용/체크카드' },
  { id: 'other', label: '기타' },
] as const;

/** 원장 수기 완납 모달 기본 4종 */
export const ONSITE_PAYMENT_METHOD_OPTIONS = [
  { id: 'local_currency', label: '지역사랑상품권' },
  { id: 'onsite_card', label: '현장 카드결제' },
  { id: 'transfer', label: '계좌이체' },
  { id: 'cash', label: '현금' },
] as const;

export function formatPaymentMethodLabel(method?: string | null): string {
  if (!method) return '-';
  const found = PAYMENT_METHOD_OPTIONS.find((m) => m.id === method);
  if (found) return found.label;
  if (method === 'online') return '온라인';
  return String(method);
}

export function formatBankAccountText(
  bankAccount?: string | { bank: string; accountNumber: string; holder: string }
): string {
  if (!bankAccount) return '';
  if (typeof bankAccount === 'string') return bankAccount.trim();
  const parts = [bankAccount.bank, bankAccount.accountNumber, bankAccount.holder].filter(Boolean);
  return parts.join(' ').trim();
}
