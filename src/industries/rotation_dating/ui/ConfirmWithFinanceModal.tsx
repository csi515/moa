import { useEffect, useState } from 'react';
import { FormModal } from '@/shared/components/ui/FormModal';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { ToggleSwitch } from '@/shared/components/ui/ToggleSwitch';
import { Money } from '@/shared/components/ui/Money';
import type {
  DatingApplicationWithCustomer,
  DatingEventRow,
} from '../services/rotationDatingService';
import {
  listAvailableDatingPasses,
  type DatingPassOption,
} from '../services/rotationDatingFinanceService';

interface ConfirmWithFinanceModalProps {
  isOpen: boolean;
  organizationId: string;
  app: DatingApplicationWithCustomer | null;
  event: DatingEventRow | null;
  onClose: () => void;
  onConfirm: (payload: {
    applicationId: string;
    passId: string | null;
    discountAmount: number;
    recordLedger: boolean;
    paymentMethod: 'transfer' | 'card' | 'cash' | 'online';
  }) => Promise<void>;
  isSubmitting: boolean;
}

export function ConfirmWithFinanceModal({
  isOpen,
  organizationId,
  app,
  event,
  onClose,
  onConfirm,
  isSubmitting,
}: ConfirmWithFinanceModalProps) {
  const [passes, setPasses] = useState<DatingPassOption[]>([]);
  const [selectedPassId, setSelectedPassId] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [recordLedger, setRecordLedger] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<'transfer' | 'card' | 'cash' | 'online'>('transfer');

  useEffect(() => {
    if (!isOpen || !organizationId) return;
    let cancelled = false;
    void listAvailableDatingPasses(organizationId)
      .then((rows) => {
        if (!cancelled) setPasses(rows);
      })
      .catch(() => {
        if (!cancelled) setPasses([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, organizationId]);

  if (!app || !event) return null;

  const alreadyDeducted = Boolean(app.voucher_deducted_at);
  const alreadyInLedger = Boolean(app.ledger_income_id);
  const parsedDiscount = Math.max(0, Number(discountAmount) || 0);
  const netPayable = Math.max(0, Number(event.price || 0) - Math.max(parsedDiscount, app.discount_amount));

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={`입금 · 할인권 · 좌석 확정 — ${app.customer?.name ?? '참가자'}`}
      submitLabel="확정 처리"
      isSubmitting={isSubmitting}
      onSubmit={(e) => {
        e.preventDefault();
        void onConfirm({
          applicationId: app.id,
          passId: !alreadyDeducted && selectedPassId ? selectedPassId : null,
          discountAmount: !alreadyDeducted && selectedPassId ? parsedDiscount : 0,
          recordLedger: !alreadyInLedger && recordLedger,
          paymentMethod,
        });
      }}
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center justify-between text-sm">
          <span className="text-slate-600">실 결제 예상 금액</span>
          <span className="font-bold text-slate-900"><Money amount={netPayable} /></span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-700">할인권 / 이용권 차감 (선택)</label>
            {alreadyDeducted && <StatusBadge status="info" size="sm">이미 차감됨 (중복 차단)</StatusBadge>}
          </div>
          {!alreadyDeducted && (
            <>
              <Select
                value={selectedPassId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedPassId(id);
                  if (id && parsedDiscount === 0) setDiscountAmount('10000');
                  if (!id) setDiscountAmount('0');
                }}
              >
                <option value="">할인권 미적용</option>
                {passes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.pass_name} (잔여 {p.remaining_count}회 · ~{p.expires_at})
                  </option>
                ))}
              </Select>
              {selectedPassId && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">할인 금액 (원)</label>
                  <Input
                    type="number"
                    min={0}
                    max={Number(event.price || 0)}
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(e.target.value)}
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div className="space-y-2 border-t border-slate-200 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-700">매출 원장 자동 기록</span>
            {alreadyInLedger ? (
              <StatusBadge status="success" size="sm">원장 확인 완료</StatusBadge>
            ) : (
              <ToggleSwitch
                enabled={recordLedger}
                onChange={setRecordLedger}
                ariaLabel="매출 원장 자동 기록"
              />
            )}
          </div>
          {!alreadyInLedger && recordLedger && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">입금 수단</label>
              <Select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as 'transfer' | 'card' | 'cash' | 'online')
                }
              >
                <option value="transfer">계좌이체</option>
                <option value="card">카드</option>
                <option value="cash">현금</option>
                <option value="online">온라인 결제</option>
              </Select>
            </div>
          )}
        </div>
      </div>
    </FormModal>
  );
}
