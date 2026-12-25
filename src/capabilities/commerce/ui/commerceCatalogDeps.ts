import type {
  Textbook,
  TextbookSale,
  TextbookPayment,
  TextbookInventoryTransaction,
} from '../textbookTypes';
import type { ConfirmDialogOptions } from '@/shared/feedback/confirmTypes';
import type { StorageKey } from '@/services/adapters/storageKeys';

export type CommercePaymentMethod = 'card' | 'cash' | 'transfer' | 'kakaopay' | 'other';

export interface CommerceCustomerSummary {
  id: string;
  name: string;
  phone?: string;
  status?: string;
  school?: string;
  grade?: string;
  level?: string;
  parentName?: string;
  parentPhone?: string;
  teacherName?: string;
}

export interface CommerceCatalogToast {
  (message: string, type?: 'success' | 'error' | 'info' | 'warning'): void;
  error: (err: unknown, fallback?: string) => void;
}

export interface CommerceAcademySettings {
  name?: string;
  phone?: string;
  address?: string;
  representative?: string;
  directorName?: string;
  sealUrl?: string;
  stampImageUrl?: string;
  businessNumber?: string;
}

export interface CommerceCatalogDeps {
  showToast: CommerceCatalogToast;
  openConfirmDialog: (options: ConfirmDialogOptions) => void;
  triggerRefresh: () => void;
  setActiveTab?: (tab: string) => void;
  academySettings?: CommerceAcademySettings;
  getCustomers: () => CommerceCustomerSummary[];
  getItems: () => Textbook[];
  getActiveItems: () => Textbook[];
  getSales: () => TextbookSale[];
  getSaleById: (id: string) => TextbookSale | undefined;
  getPayments: () => TextbookPayment[];
  getPaymentsBySaleId: (saleId: string) => TextbookPayment[];
  getInventoryTransactions: () => TextbookInventoryTransaction[];
  listStockHistory?: () => Promise<TextbookInventoryTransaction[]>;
  syncAllStockMirrors?: () => Promise<unknown>;
  refreshFromDb?: () => Promise<unknown>;
  subscribe: (cb: (changedKey?: StorageKey | string) => void) => () => void;
  saveItem: (data: Partial<Textbook> & { title: string }) => Promise<unknown> | unknown;
  setItemForSale: (id: string, isForSale: boolean) => Promise<boolean>;
  createSale: (params: {
    studentId: string;
    textbookId: string;
    quantity: number;
    unitPrice: number;
    discount: number;
    initialPaymentAmount: number;
    paymentMethod: CommercePaymentMethod | null;
    saleDate: string;
    memo: string;
    updateStudentCurrentTextbook?: boolean;
  }) => Promise<{ sale: TextbookSale }>;
  cancelSale: (saleId: string, reason: string) => Promise<boolean>;
  recordPayment: (
    saleId: string,
    amount: number,
    method: CommercePaymentMethod,
    date: string,
    memo: string
  ) => Promise<{ payment: TextbookPayment; updatedSale: TextbookSale }>;
  adjustStock: (
    itemId: string,
    delta: number,
    type: 'inbound' | 'adjust' | 'return',
    memo: string
  ) => Promise<{ textbook: Textbook } | null>;
}
