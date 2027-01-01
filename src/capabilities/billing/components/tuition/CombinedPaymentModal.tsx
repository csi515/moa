import React, { useMemo, useState } from 'react';
import type { PaymentMethod } from '@/capabilities/billing/finance/paymentMethod';
import { TuitionService } from '@/capabilities/billing/finance/services/tuitionService';
import { billingStorage } from '@/capabilities/billing/infrastructure/billingStorage';
import { useCombinedPaymentSubmit } from '@/capabilities/billing/finance/application/useCombinedPaymentSubmit';
import {
  buildCombinedPaymentRequest,
  clampPayableAmount,
  sumSelectedPayable,
  unpaidCombinedBillingLines,
} from '@/capabilities/billing/finance/application/combinedPaymentSelection';
import { generateTuitionReceiptText } from '@/capabilities/billing/receiptShareHelpers';
import { usePermissions } from '@/core/auth/usePermissions';
import { getCustomerLabel } from '@/core/industry/industryUi';
import { useModuleLabels } from '@/core/labels';
import { useAsyncLock, useClipboard } from '@/shared/hooks';
import { Modal } from '@/shared/components/ui/Modal';
import { Button, Input, Select } from '@/shared/components/ui';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { CreditCard, CheckSquare, Square, CheckCircle2, Plus, Trash2, Copy, Check } from 'lucide-react';
import { formatCurrency } from '@/utils/formatters';
import { ONSITE_PAYMENT_METHOD_OPTIONS } from '@/capabilities/billing/finance/paymentMethodLabels';
import { todayIsoLocal } from '@/shared/utils/localDate';

export interface CombinedPaymentStudent {
  id: string;
  name: string;
}

interface CombinedPaymentModalProps {
  student: CombinedPaymentStudent;
  yearMonth?: string;
  initialInvoiceId?: string;
  customerLabel?: string;
  onSuccess: () => void;
  onClose: () => void;
}

type CatalogTextbook = ReturnType<typeof TuitionService.getTextbooks>[number];

interface AddedTextbookDraft {
  tempId: string;
  textbook: CatalogTextbook;
  quantity: number;
  unitPrice: number;
  payAmount: number;
}

interface AddedEventFeeDraft {
  tempId: string;
  eventId?: string;
  title: string;
  amount: number;
}

export const CombinedPaymentModal: React.FC<CombinedPaymentModalProps> = ({
  student,
  yearMonth,
  initialInvoiceId,
  customerLabel: customerLabelProp,
  onSuccess,
  onClose,
}) => {
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const customerLabel = customerLabelProp || labels.customer.singular || getCustomerLabel(industry);
  const { submit, submitting, notifySuccess, notifyError } = useCombinedPaymentSubmit({
    studentName: student.name,
    customerLabel,
    onSuccess,
  });
  const { isLocked, runWithLock } = useAsyncLock({ cooldownMs: 500 });
  const { copied, copy } = useClipboard({ timeout: 2000 });

  const billingSummary = TuitionService.getStudentBillingSummary(student.id, yearMonth);
  const { invoices: unpaidInvoices, sales: unpaidSales } = unpaidCombinedBillingLines(billingSummary);

  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>(() => {
    if (initialInvoiceId && unpaidInvoices.some((i) => i.id === initialInvoiceId)) {
      return [initialInvoiceId];
    }
    return unpaidInvoices.map((i) => i.id);
  });
  const [selectedSaleIds, setSelectedSaleIds] = useState<string[]>(unpaidSales.map((s) => s.id));
  const [invoiceAmounts, setInvoiceAmounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(unpaidInvoices.map((i) => [i.id, i.unpaidAmount]))
  );
  const [saleAmounts, setSaleAmounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(unpaidSales.map((s) => [s.id, s.unpaidAmount]))
  );

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('onsite_card');
  const [paymentDate, setPaymentDate] = useState(todayIsoLocal);
  const [memo, setMemo] = useState('');
  const [cashReceiptIssued, setCashReceiptIssued] = useState(false);

  // 교재 선택 추가 상태
  const availableTextbooks = useMemo(
    () => TuitionService.getTextbooks().filter((tb) => tb.isForSale !== false),
    []
  );
  const [showTextbookPicker, setShowTextbookPicker] = useState(false);
  const [pickerTextbookId, setPickerTextbookId] = useState<string>(
    () => availableTextbooks[0]?.id || ''
  );
  const [pickerQty, setPickerQty] = useState<number>(1);
  const [addedTextbooks, setAddedTextbooks] = useState<AddedTextbookDraft[]>([]);

  // 콩쿨 · 연주회 참가비 추가 상태
  const eventFeePresets = useMemo(() => {
    const events = TuitionService.getEvents().filter(
      (ev) => ev.type === 'concert' || ev.type === 'competition'
    );
    return events.map((ev) => ({
      id: ev.id,
      title: ev.title,
      amount: Math.max(0, Number(ev.participationFee ?? 0)),
    }));
  }, []);
  const [showFeePicker, setShowFeePicker] = useState(false);
  const [feePresetId, setFeePresetId] = useState<string>('custom');
  const [feeTitle, setFeeTitle] = useState<string>('콩쿨 참가비');
  const [feeAmount, setFeeAmount] = useState<number>(0);
  const [addedEventFees, setAddedEventFees] = useState<AddedEventFeeDraft[]>([]);

  const selectedInvoiceTotal = sumSelectedPayable(unpaidInvoices, selectedInvoiceIds, invoiceAmounts);
  const addedTextbookTotal = addedTextbooks.reduce((sum, item) => sum + item.payAmount, 0);
  const selectedSaleTotal =
    sumSelectedPayable(unpaidSales, selectedSaleIds, saleAmounts) + addedTextbookTotal;
  const addedEventFeeTotal = addedEventFees.reduce((sum, item) => sum + item.amount, 0);
  const grandSelectedTotal = selectedInvoiceTotal + selectedSaleTotal + addedEventFeeTotal;

  const handleAddEventFee = () => {
    const trimmed = feeTitle.trim();
    const amount = Math.max(0, Number(feeAmount) || 0);
    if (!trimmed || amount <= 0) return;
    setAddedEventFees((prev) => [
      ...prev,
      {
        tempId: `fee_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        eventId: feePresetId !== 'custom' ? feePresetId : undefined,
        title: trimmed,
        amount,
      },
    ]);
    setShowFeePicker(false);
  };

  const handleCopyReceipt = () => {
    const methodLabel =
      ONSITE_PAYMENT_METHOD_OPTIONS.find((m) => m.id === paymentMethod)?.label || '기타';
    const text = generateTuitionReceiptText({
      studentName: student.name,
      yearMonth: yearMonth || paymentDate.slice(0, 7),
      payAmount: grandSelectedTotal,
      payMethodLabel: methodLabel,
      payDate: paymentDate,
      memo,
    });
    void copy(text);
  };

  const handleAddTextbook = () => {
    const tb = availableTextbooks.find((item) => item.id === pickerTextbookId);
    if (!tb) return;
    const qty = Math.max(1, Number(pickerQty) || 1);
    const unitPrice = Number(tb.salePrice ?? tb.price ?? 0);
    const total = qty * unitPrice;
    setAddedTextbooks((prev) => [
      ...prev,
      {
        tempId: `tb_${tb.id}_${Date.now()}`,
        textbook: tb,
        quantity: qty,
        unitPrice,
        payAmount: total,
      },
    ]);
    setPickerQty(1);
    setShowTextbookPicker(false);
  };

  const toggleInvoice = (id: string) => {
    setSelectedInvoiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSale = (id: string) => {
    setSelectedSaleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runWithLock(async () => {
      try {
        for (const item of addedTextbooks) {
          await TuitionService.createTextbookSale({
            studentId: student.id,
            textbookId: item.textbook.id,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            initialPaymentAmount: item.payAmount,
            paymentMethod,
            saleDate: paymentDate,
            memo: memo.trim() || undefined,
          });
        }

        for (const fee of addedEventFees) {
          billingStorage.saveIncomeEntry({
            date: paymentDate,
            category: 'recital',
            amount: fee.amount,
            description: `${student.name} · ${fee.title}`,
            payer: student.name,
            paymentMethod,
            memo: memo.trim(),
            sourceType: fee.eventId ? 'recital' : 'manual',
            sourceId: fee.eventId ? `${fee.eventId}:${student.id}` : undefined,
          });
        }

        const hasExistingLines =
          selectedInvoiceIds.length > 0 || selectedSaleIds.length > 0;

        if (hasExistingLines) {
          await submit(
            buildCombinedPaymentRequest({
              studentId: student.id,
              yearMonth,
              invoices: unpaidInvoices,
              sales: unpaidSales,
              selectedInvoiceIds,
              selectedSaleIds,
              invoiceAmounts,
              saleAmounts,
              paymentMethod,
              paymentDate,
              memo,
              cashReceiptIssued,
            })
          );
        } else if (addedTextbooks.length > 0 || addedEventFees.length > 0) {
          notifySuccess(grandSelectedTotal);
        }
      } catch (err) {
        notifyError(err);
      }
    });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${student.name} · 통합 수납`}
      maxWidth="xl"
      intent="form"
      dirty={Boolean(memo.trim() || addedTextbooks.length > 0 || addedEventFees.length > 0)}
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
        <p className="text-xs text-slate-500 -mt-2 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-slate-800" />
          항목별 납부 금액을 지정합니다. 자동 배분은 하지 않습니다.
        </p>

        <div className="space-y-2">
          <span className="font-bold text-slate-800">미납 수강료 ({unpaidInvoices.length})</span>
          {unpaidInvoices.length === 0 ? (
            <p className="p-3 bg-slate-50 rounded-xl text-slate-400 text-center">미납 수강료 없음</p>
          ) : (
            unpaidInvoices.map((inv) => {
              const isChecked = selectedInvoiceIds.includes(inv.id);
              return (
                <div
                  key={inv.id}
                  className={`p-3 rounded-xl border space-y-2 ${
                    isChecked ? 'border-slate-300 bg-slate-50/50' : 'border-slate-200'
                  }`}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleInvoice(inv.id)}
                    className="w-full flex items-center justify-between gap-2 text-left min-h-[44px] h-auto px-0 py-0 hover:bg-transparent"
                  >
                    <span className="flex items-center gap-2">
                      {isChecked ? (
                        <CheckSquare className="w-4 h-4 text-slate-800" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                      <span className="font-bold text-slate-900">{inv.yearMonth} 수강료</span>
                    </span>
                    <span className="text-rose-600 font-black tabular-nums">
                      잔액 {formatCurrency(inv.unpaidAmount)}
                    </span>
                  </Button>
                  {isChecked && (
                    <label className="block">
                      <span className="text-[11px] text-slate-500">이번 납부액</span>
                      <div className="mt-1">
                        <CurrencyInput
                          value={invoiceAmounts[inv.id] ?? 0}
                          max={inv.unpaidAmount}
                          onChange={(val) =>
                            setInvoiceAmounts((prev) => ({
                              ...prev,
                              [inv.id]: clampPayableAmount(val, inv.unpaidAmount),
                            }))
                          }
                          className="font-bold"
                        />
                      </div>
                    </label>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-800">
              교재비 ({unpaidSales.length + addedTextbooks.length})
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowTextbookPicker((prev) => !prev)}
            >
              교재 선택
            </Button>
          </div>

          {showTextbookPicker && (
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2.5">
              {availableTextbooks.length === 0 ? (
                <p className="text-xs text-slate-500">
                  교재 관리에 등록된 판매 가능 교재가 없습니다.
                </p>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                  <div className="flex-1 min-w-0">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      교재 선택
                    </label>
                    <Select
                      selectSize="sm"
                      value={pickerTextbookId}
                      onChange={(e) => setPickerTextbookId(e.target.value)}
                    >
                      {availableTextbooks.map((tb) => {
                        const price = Number(tb.salePrice ?? tb.price ?? 0);
                        return (
                          <option key={tb.id} value={tb.id}>
                            {tb.title} ({formatCurrency(price)})
                          </option>
                        );
                      })}
                    </Select>
                  </div>
                  <div className="w-full sm:w-20">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      수량
                    </label>
                    <Input
                      type="number"
                      inputSize="sm"
                      min={1}
                      value={pickerQty}
                      onChange={(e) => setPickerQty(Math.max(1, Number(e.target.value) || 1))}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleAddTextbook}
                  >
                    적용
                  </Button>
                </div>
              )}
            </div>
          )}

          {unpaidSales.length === 0 && addedTextbooks.length === 0 ? (
            <p className="p-3 bg-slate-50 rounded-xl text-slate-400 text-center">선택된 교재비 없음</p>
          ) : (
            <>
              {addedTextbooks.map((item) => {
                const lineTotal = item.quantity * item.unitPrice;
                return (
                  <div
                    key={item.tempId}
                    className="p-3 rounded-xl border border-amber-300 bg-amber-50/50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {item.textbook.title} ({item.quantity}권)
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-amber-700 font-black tabular-nums">
                          {formatCurrency(lineTotal)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() =>
                            setAddedTextbooks((prev) =>
                              prev.filter((row) => row.tempId !== item.tempId)
                            )
                          }
                          className="text-slate-400 hover:text-rose-600"
                          aria-label={`${item.textbook.title} 제거`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                    <label className="block">
                      <span className="text-[11px] text-slate-500">이번 납부액</span>
                      <div className="mt-1">
                        <CurrencyInput
                          value={item.payAmount}
                          max={lineTotal}
                          onChange={(val) => {
                            const next = clampPayableAmount(val, lineTotal);
                            setAddedTextbooks((prev) =>
                              prev.map((row) =>
                                row.tempId === item.tempId ? { ...row, payAmount: next } : row
                              )
                            );
                          }}
                          className="font-bold bg-white"
                        />
                      </div>
                    </label>
                  </div>
                );
              })}

              {unpaidSales.map((sale) => {
                const isChecked = selectedSaleIds.includes(sale.id);
                return (
                  <div
                    key={sale.id}
                    className={`p-3 rounded-xl border space-y-2 ${
                      isChecked ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200'
                    }`}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleSale(sale.id)}
                      className="w-full flex items-center justify-between gap-2 text-left min-h-[44px] h-auto px-0 py-0 hover:bg-transparent"
                    >
                      <span className="flex items-center gap-2">
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-amber-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                        <span className="font-bold text-slate-900">{sale.textbookTitle}</span>
                      </span>
                      <span className="text-rose-600 font-black tabular-nums">
                        잔액 {formatCurrency(sale.unpaidAmount)}
                      </span>
                    </Button>
                    {isChecked && (
                      <label className="block">
                        <span className="text-[11px] text-slate-500">이번 납부액</span>
                        <div className="mt-1">
                          <CurrencyInput
                            value={saleAmounts[sale.id] ?? 0}
                            max={sale.unpaidAmount}
                            onChange={(val) =>
                              setSaleAmounts((prev) => ({
                                ...prev,
                                [sale.id]: clampPayableAmount(val, sale.unpaidAmount),
                              }))
                            }
                            className="font-bold"
                          />
                        </div>
                      </label>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* 콩쿨 · 연주회 참가비 섹션 */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-800">
              추가 비용 (콩쿨·연주회·특강 등) ({addedEventFees.length})
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowFeePicker((prev) => !prev)}
            >
              추가 비용 입력
            </Button>
          </div>

          {showFeePicker && (
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2.5">
              {eventFeePresets.length > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    등록된 행사 불러오기
                  </label>
                  <Select
                    selectSize="sm"
                    value={feePresetId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFeePresetId(val);
                      const found = eventFeePresets.find((p) => p.id === val);
                      if (found) {
                        setFeeTitle(found.title);
                        setFeeAmount(found.amount);
                      }
                    }}
                  >
                    <option value="custom">직접 입력</option>
                    {eventFeePresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({formatCurrency(p.amount)})
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                <div className="flex-1 min-w-0">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    항목명
                  </label>
                  <Input
                    type="text"
                    inputSize="sm"
                    placeholder="예: 정기 연주회 / 콩쿨 참가비"
                    value={feeTitle}
                    onChange={(e) => setFeeTitle(e.target.value)}
                  />
                </div>
                <div className="w-full sm:w-36">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    금액
                  </label>
                  <CurrencyInput
                    inputSize="sm"
                    value={feeAmount}
                    onChange={(val) => setFeeAmount(Math.max(0, val))}
                  />
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleAddEventFee}
                >
                  적용
                </Button>
              </div>
            </div>
          )}

          {addedEventFees.map((fee) => (
            <div
              key={fee.tempId}
              className="p-3 rounded-xl border border-blue-200 bg-blue-50/40 flex items-center justify-between gap-2"
            >
              <span className="font-bold text-slate-900 truncate">{fee.title}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-blue-700 font-black tabular-nums">
                  {formatCurrency(fee.amount)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() =>
                    setAddedEventFees((prev) => prev.filter((row) => row.tempId !== fee.tempId))
                  }
                  className="text-slate-400 hover:text-rose-600"
                  aria-label={`${fee.title} 제거`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">결제 방법</label>
            <Select
              selectSize="md"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              aria-label="결제 방법"
              className="bg-white"
            >
              {ONSITE_PAYMENT_METHOD_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
              <option value="card">신용/체크카드</option>
              <option value="other">기타</option>
            </Select>
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">수납 일자</label>
            <Input
              type="date"
              aria-label="수납 일자"
              inputSize="md"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="rounded-xl"
            />
          </div>
        </div>

        <Input
          type="text"
          inputSize="md"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="수납 메모 (선택)"
          className="rounded-xl"
        />

        <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            className="w-4 h-4 rounded border-slate-300 text-emerald-600"
            checked={cashReceiptIssued}
            onChange={(e) => setCashReceiptIssued(e.target.checked)}
          />
          <span className="text-xs font-semibold text-slate-700">
            현장에서 현금영수증을 발행함 (기록용)
          </span>
        </label>

        <div className="p-4 bg-blue-50 text-blue-900 border border-blue-200 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-blue-700 font-semibold block text-[11px]">이번 납부 합계</span>
            <span className="text-xs text-blue-600 tabular-nums">
              수강료 {formatCurrency(selectedInvoiceTotal)} + 교재{' '}
              {formatCurrency(selectedSaleTotal)}
              {addedEventFeeTotal > 0 ? ` + 추가비 ${formatCurrency(addedEventFeeTotal)}` : ''}
            </span>
          </div>
          <span className="text-xl font-black text-blue-700 tabular-nums">
            {formatCurrency(grandSelectedTotal)}
          </span>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={handleCopyReceipt}
            leftIcon={
              copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-700" />
              )
            }
            className="text-xs font-bold rounded-xl"
          >
            {copied ? '복사 완료!' : '카톡 영수증 복사'}
          </Button>
          <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="default"
            onClick={onClose}
            className="text-xs font-medium rounded-xl"
          >
            취소
          </Button>
          <Button
            type="submit"
            variant="success"
            size="default"
            disabled={grandSelectedTotal <= 0 || submitting || isLocked}
            className="text-xs font-semibold rounded-xl gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span className="tabular-nums">
              {submitting || isLocked
                ? '수납 처리 중...'
                : `수납 · 수입 반영 (${formatCurrency(grandSelectedTotal)})`}
            </span>
          </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
