import React from 'react';
import { Save } from 'lucide-react';
import type { PaymentMethod } from '@/capabilities/billing/finance/billingLedgerTypes';
import type { CategoryOption } from '@/capabilities/billing/finance/categories';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { Button, Input, Modal, Select } from '@/shared/components/ui';

export interface LedgerEntryFormData {
  date: string;
  category: string;
  amount: number;
  description: string;
  counterparty: string;
  paymentMethod: PaymentMethod;
  memo: string;
}

export interface LedgerEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  isEditing: boolean;
  modalKind: 'income' | 'expense';
  onModalKindChange: (kind: 'income' | 'expense') => void;
  formData: LedgerEntryFormData;
  setFormData: React.Dispatch<React.SetStateAction<LedgerEntryFormData>>;
  modalCategories: CategoryOption[];
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

/** 통합 수입·지출 등록/수정 모달 */
export const LedgerEntryModal: React.FC<LedgerEntryModalProps> = ({
  isOpen,
  onClose,
  isEditing,
  modalKind,
  onModalKindChange,
  formData,
  setFormData,
  modalCategories,
  isSubmitting,
  onSubmit,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={
      isEditing
        ? modalKind === 'income'
          ? '수입 내역 수정'
          : '지출 내역 수정'
        : modalKind === 'income'
          ? '신규 수입 등록'
          : '신규 지출 등록'
    }
    maxWidth="lg"
    intent="form"
  >
    <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4">
      {!isEditing && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={modalKind === 'income' ? 'primary' : 'secondary'}
            onClick={() => onModalKindChange('income')}
            className="rounded-xl font-bold"
          >
            수입
          </Button>
          <Button
            type="button"
            variant={modalKind === 'expense' ? 'primary' : 'secondary'}
            onClick={() => onModalKindChange('expense')}
            className="rounded-xl font-bold"
          >
            지출
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {modalKind === 'income' ? '수입 일자 *' : '지출 일자 *'}
          </label>
          <Input
            type="date"
            required
            value={formData.date}
            onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">항목 분류 *</label>
          <Select
            selectSize="sm"
            value={formData.category}
            onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
          >
            {modalCategories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">금액 *</label>
          <CurrencyInput
            value={formData.amount}
            onChange={(val) => setFormData((prev) => ({ ...prev, amount: val }))}
            placeholder="금액 입력"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">결제 수단</label>
          <Select
            selectSize="sm"
            value={formData.paymentMethod}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                paymentMethod: e.target.value as PaymentMethod,
              }))
            }
          >
            <option value="card">카드</option>
            <option value="transfer">계좌이체</option>
            <option value="cash">현금</option>
            <option value="other">기타</option>
          </Select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">적요 *</label>
        <Input
          type="text"
          required
          value={formData.description}
          onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
          placeholder={
            modalKind === 'income'
              ? '예: 특강 수강료, 공간 대여 등'
              : '예: 12월 임대료, 장비 유지비, 사무용품'
          }
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          {modalKind === 'income' ? '입금처 (선택)' : '결제처 / 수령인 (선택)'}
        </label>
        <Input
          type="text"
          value={formData.counterparty}
          onChange={(e) => setFormData((prev) => ({ ...prev, counterparty: e.target.value }))}
          placeholder={modalKind === 'income' ? '예: 김민수 회원' : '예: ○○거래처, 건물주'}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">메모 (선택)</label>
        <Input
          type="text"
          value={formData.memo}
          onChange={(e) => setFormData((prev) => ({ ...prev, memo: e.target.value }))}
          placeholder="상세 비고 사항"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
        <Button type="button" variant="secondary" onClick={onClose} className="rounded-xl">
          취소
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={isSubmitting}
          isLoading={isSubmitting}
          className="rounded-xl gap-1.5"
        >
          <Save className="w-4 h-4" />
          {isEditing ? '수정 저장' : modalKind === 'income' ? '수입 등록' : '지출 등록'}
        </Button>
      </div>
    </form>
  </Modal>
);
