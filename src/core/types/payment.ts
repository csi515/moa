/**
 * 업종 중립 결제 수단 유니온 (Core SSOT).
 * billing / commerce / industry 모듈이 순환 참조 없이 공유한다.
 */
export type PaymentMethod =
  | 'card'
  | 'transfer'
  | 'cash'
  | 'other'
  | 'local_currency'
  | 'onsite_card';
