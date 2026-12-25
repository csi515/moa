import type { Textbook, TextbookPayment, TextbookSale } from '@/capabilities/commerce/textbookTypes';
import { STORAGE_KEYS } from '@/services/adapters/storageKeys';
import { setItem } from '@/services/storage/helpers';

/**
 * 교재 카탈로그·판매·수납 로컬 캐시 미러 단일 진입점 (SSOT).
 */
export function mirrorTextbooks(textbooks: Textbook[]): void {
  setItem(STORAGE_KEYS.TEXTBOOKS, textbooks);
}

export function mirrorTextbookSales(sales: TextbookSale[]): void {
  setItem(STORAGE_KEYS.TEXTBOOK_SALES, sales);
}

export function mirrorTextbookPayments(payments: TextbookPayment[]): void {
  setItem(STORAGE_KEYS.TEXTBOOK_PAYMENTS, payments);
}
