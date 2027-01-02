import React, { useState } from 'react';
import { Button, Input, Modal } from '@/shared/components/ui';
import { showToast } from '@/shared/feedback/uiFeedback';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import { shiftDateIso, todayIsoLocal, yearMonthLocal } from '@/shared/utils/localDate';
import type { InvoiceRecord } from '../domain/billingInvoicingEngine';

interface NewInvoiceModalProps {
  onClose: () => void;
  onCreated: (inv: InvoiceRecord) => void;
}

export const BillingInvoicingNewModal: React.FC<NewInvoiceModalProps> = ({
  onClose,
  onCreated,
}) => {
  const [memberName, setMemberName] = useState('');
  const [amount, setAmount] = useState('2000000');
  const [billingYearMonth, setBillingYearMonth] = useState(yearMonthLocal());
  const [dueDate, setDueDate] = useState(shiftDateIso(todayIsoLocal(), 14));

  const isDirty = Boolean(memberName.trim());
  const { confirmDiscard } = useDirtyFormGuard({ isDirty });

  const handleSafeClose = async () => {
    if (await confirmDiscard()) {
      onClose();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) {
      showToast('거래처명을 입력해주세요.', 'warning');
      return;
    }

    const numAmount = Number(amount) || 0;
    if (numAmount <= 0) {
      showToast('올바른 청구 금액을 입력해주세요.', 'warning');
      return;
    }

    const newInv: InvoiceRecord = {
      id: `inv-${Date.now().toString().slice(-4)}`,
      memberId: `cust-${Date.now().toString().slice(-3)}`,
      memberName: memberName.trim(),
      amount: numAmount,
      billingYearMonth,
      dueDate,
      status: 'PENDING',
    };

    onCreated(newInv);
  };

  return (
    <Modal
      isOpen={true}
      onClose={handleSafeClose}
      title="신규 정기 청구서 발행"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            거래처 / 고객명
          </label>
          <Input
            type="text"
            inputSize="sm"
            required
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            placeholder="예: (주)알파인더스트리"
            className="text-xs rounded-xl"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            청구 금액 (원)
          </label>
          <Input
            type="number"
            inputSize="sm"
            required
            step="10000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="text-xs rounded-xl font-mono"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              청구년월
            </label>
            <Input
              type="month"
              inputSize="sm"
              required
              value={billingYearMonth}
              onChange={(e) => setBillingYearMonth(e.target.value)}
              className="text-xs rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              납부 기한
            </label>
            <Input
              type="date"
              inputSize="sm"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="text-xs rounded-xl"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleSafeClose}
            className="rounded-xl text-xs font-bold text-slate-600"
          >
            취소
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700"
          >
            청구서 발행하기
          </Button>
        </div>
      </form>
    </Modal>
  );
};
