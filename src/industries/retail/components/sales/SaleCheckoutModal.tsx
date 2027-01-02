import { useEffect, useMemo, useState, type FC } from 'react';
import { useApp } from '@/context/AppContext';
import type { CustomerSearchResult } from '@/core/customer/services/customerLinkService';
import {
  maxRedeemablePoints,
  pointRedeemService,
} from '@/capabilities/commerce';
import { creditWalletService } from '@/capabilities/credit_wallet';
import { Modal } from '@/shared/components';
import { AlertBanner, Button } from '@/shared/components/ui';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import { useAsyncLock } from '@/shared/hooks';
import { formatCurrency } from '@/utils/formatters';
import { idempotencyCapability } from '@/core/idempotency';
import { saleService } from '../../services/saleService';
import {
  cartLineAmount,
  cartTotalAmount,
  buildProductNameSnapshot,
  type SaleCartLine,
  type SaleCreateInput,
  type SalePaymentMethod,
  type SaleWithItems,
  type SplitPaymentDetail,
} from '../../types/sale';
import { POS_PAYMENT_OPTIONS, SALE_POS_COPY as COPY } from './salePosCopy';
import { SaleCustomerPicker } from './SaleCustomerPicker';
import {
  CashCalculatorSection,
  DepositPaymentSection,
  SplitPaymentSection,
} from './SaleCheckoutPaymentSections';

interface Props {
  isOpen: boolean;
  organizationId: string;
  lines: SaleCartLine[];
  onClose: () => void;
  onCompleted: (
    totalAmount: number,
    sale?: SaleWithItems,
    changeInfo?: { received: number; change: number },
    splitDetail?: SplitPaymentDetail
  ) => void;
  onError: (message: string) => void;
}

export const SaleCheckoutModal: FC<Props> = ({
  isOpen,
  organizationId,
  lines,
  onClose,
  onCompleted,
  onError,
}) => {
  const { openConfirmDialog } = useApp();
  const [selectedMethod, setSelectedMethod] = useState<SalePaymentMethod | 'split'>('card');
  const [customer, setCustomer] = useState<CustomerSearchResult | null>(null);
  const { withLock, isLocked: saving } = useAsyncLock();
  const [pointsEnabled, setPointsEnabled] = useState(false);
  const [pointBalance, setPointBalance] = useState(0);
  const [pointsUseInput, setPointsUseInput] = useState('');
  const [pointsLoading, setPointsLoading] = useState(false);

  const [depositBalance, setDepositBalance] = useState<number>(0);
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositLoadError, setDepositLoadError] = useState<string | null>(null);
  const [criticalRefundAlert, setCriticalRefundAlert] = useState<string | null>(null);

  const [receivedInput, setReceivedInput] = useState<string>('');
  const [splitCashInput, setSplitCashInput] = useState<string>('');
  const [splitReceivedInput, setSplitReceivedInput] = useState<string>('');

  const total = useMemo(() => cartTotalAmount(lines), [lines]);
  const maxPoints = useMemo(() => maxRedeemablePoints(pointBalance, total), [pointBalance, total]);

  const pointsToUse = useMemo(() => {
    if (!pointsEnabled || !customer || maxPoints <= 0) return 0;
    const raw = Math.floor(Number(pointsUseInput) || 0);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return Math.min(raw, maxPoints);
  }, [pointsEnabled, customer, maxPoints, pointsUseInput]);

  const payable = Math.max(0, total - pointsToUse);
  const canUsePoints = pointsEnabled && !!customer && maxPoints > 0;

  const receivedAmount = useMemo(() => {
    const n = Number(receivedInput.replace(/[^\d]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [receivedInput]);
  const changeAmount = receivedAmount - payable;

  const splitCashAmount = useMemo(() => {
    const n = Number(splitCashInput.replace(/[^\d]/g, ''));
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(n, payable);
  }, [splitCashInput, payable]);
  const splitCardAmount = Math.max(0, payable - splitCashAmount);

  const splitReceivedAmount = useMemo(() => {
    const n = Number(splitReceivedInput.replace(/[^\d]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [splitReceivedInput]);
  const splitChangeAmount = splitReceivedAmount <= 0 ? 0 : splitReceivedAmount - splitCashAmount;

  useEffect(() => {
    if (!isOpen) return;
    setSelectedMethod('card');
    setCustomer(null);
    setPointsUseInput('');
    setPointBalance(0);
    setPointsEnabled(false);
    setReceivedInput('');
    setSplitCashInput('');
    setSplitReceivedInput('');
    setDepositBalance(0);
    setDepositLoadError(null);
    setCriticalRefundAlert(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !organizationId) return;
    let cancelled = false;
    void (async () => {
      try {
        const enabled = await pointRedeemService.isRedeemEnabled(organizationId);
        if (!cancelled) setPointsEnabled(enabled);
      } catch {
        if (!cancelled) setPointsEnabled(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, organizationId]);

  useEffect(() => {
    if (!isOpen || !organizationId || !customer || !pointsEnabled) {
      setPointBalance(0);
      setPointsUseInput('');
      return;
    }
    let cancelled = false;
    setPointsLoading(true);
    void (async () => {
      try {
        const balance = await pointRedeemService.getBalance(organizationId, customer.id);
        if (cancelled) return;
        setPointBalance(balance);
        setPointsUseInput('');
      } catch (err) {
        if (cancelled) return;
        setPointBalance(0);
        onError(err instanceof Error ? err.message : COPY.saleError);
      } finally {
        if (!cancelled) setPointsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, organizationId, customer, pointsEnabled, onError]);

  useEffect(() => {
    if (!isOpen || !organizationId || !customer) {
      setDepositBalance(0);
      setDepositLoadError(null);
      return;
    }
    let cancelled = false;
    setDepositLoading(true);
    setDepositLoadError(null);
    void (async () => {
      try {
        const wallet = await creditWalletService.getWallet(organizationId, customer.id);
        if (!cancelled) setDepositBalance(wallet.totalBalance);
      } catch (err) {
        if (!cancelled) {
          setDepositBalance(0);
          setDepositLoadError(
            err instanceof Error ? err.message : '예치금 잔액을 불러오지 못했습니다.'
          );
        }
      } finally {
        if (!cancelled) setDepositLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, organizationId, customer]);

  const buildSaleItems = (): SaleCreateInput['items'] =>
    lines.map((line) => ({
      productId: line.productId,
      variantId: line.variantId,
      productNameSnapshot: buildProductNameSnapshot(line.productName, line.variantName),
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      discountAmount: line.discountAmount ?? 0,
    }));

  const finalizeSale = () => {
    void withLock(async () => {
      try {
        if (pointsToUse > maxRedeemablePoints(pointBalance, total)) {
          throw new Error(COPY.pointsExceed);
        }
        setCriticalRefundAlert(null);
        const actualPaymentMethod: SalePaymentMethod =
          selectedMethod === 'split' ? 'other' : selectedMethod;
        const paymentBreakdown =
          selectedMethod === 'split'
            ? { cash: splitCashAmount, card: splitCardAmount }
            : null;
        const idempotencyKey = idempotencyCapability.newKey();

        if (actualPaymentMethod === 'deposit') {
          if (!customer) {
            throw new Error('예치금 결제를 위해 고객 선택이 필요합니다.');
          }
          const creditRes = await creditWalletService.useCredit({
            organizationId,
            customerId: customer.id,
            amount: payable,
            description: `POS 판매 결제 (${lines[0]?.productName || '상품'}${lines.length > 1 ? ` 외 ${lines.length - 1}건` : ''})`,
            idempotencyKey,
          });
          if (!creditRes.success) {
            throw new Error(creditRes.error || '예치금 잔액이 부족하거나 차감에 실패했습니다.');
          }
        }

        let sale: SaleWithItems;
        try {
          sale = await saleService.createSale({
            organizationId,
            customerId: customer?.id ?? null,
            paymentMethod: actualPaymentMethod,
            paymentBreakdown,
            pointsUsed: pointsToUse > 0 ? pointsToUse : 0,
            items: buildSaleItems(),
            idempotencyKey,
          });
        } catch (saleErr) {
          if (actualPaymentMethod === 'deposit' && customer) {
            const refundKey = `refund:${idempotencyKey}`;
            try {
              const refundRes = await creditWalletService.refundCredit({
                organizationId,
                customerId: customer.id,
                amount: payable,
                reason: 'POS 판매 등록 실패로 인한 자동 환불',
                idempotencyKey: refundKey,
              });
              if (!refundRes.success) {
                const alertMsg = `예치금 ${formatCurrency(payable)} 차감 후 판매 등록과 자동 환불에 모두 실패했습니다(${refundRes.error || '알 수 없는 오류'}). 고객 상세에서 즉시 수동 환불해 주세요. [참조키: ${idempotencyKey}]`;
                setCriticalRefundAlert(alertMsg);
                onError(alertMsg);
              }
            } catch (refundErr) {
              const alertMsg = `예치금 ${formatCurrency(payable)} 차감 후 판매 등록과 자동 환불 중 예외가 발생했습니다(${refundErr instanceof Error ? refundErr.message : '알 수 없는 오류'}). 고객 상세에서 즉시 수동 환불해 주세요. [참조키: ${idempotencyKey}]`;
              setCriticalRefundAlert(alertMsg);
              onError(alertMsg);
            }
          }
          throw saleErr;
        }

        const paid = Math.max(0, sale.totalAmount - (sale.pointsUsed ?? 0));
        let changeInfo: { received: number; change: number } | undefined;
        let splitDetail: SplitPaymentDetail | undefined;

        if (selectedMethod === 'cash' && receivedAmount > 0) {
          changeInfo = { received: receivedAmount, change: Math.max(0, changeAmount) };
        } else if (selectedMethod === 'split') {
          splitDetail = { cashAmount: splitCashAmount, cardAmount: splitCardAmount };
          if (splitReceivedAmount > 0) {
            changeInfo = { received: splitReceivedAmount, change: Math.max(0, splitChangeAmount) };
          }
        }
        onCompleted(paid, sale, changeInfo, splitDetail);
        onClose();
      } catch (err) {
        onError(err instanceof Error ? err.message : COPY.saleError);
      }
    });
  };

  const handlePointsInput = (value: string) => {
    const digits = value.replace(/[^\d]/g, '');
    if (digits === '') {
      setPointsUseInput('');
      return;
    }
    const n = Math.floor(Number(digits));
    if (!Number.isFinite(n) || n < 0) {
      setPointsUseInput('');
      return;
    }
    setPointsUseInput(String(Math.min(n, maxPoints)));
  };

  const handleQuickCash = (amount: number, isAddition = false) => {
    setReceivedInput(String(isAddition ? receivedAmount + amount : amount));
  };

  const isDirty =
    isOpen &&
    (selectedMethod !== 'card' ||
      customer !== null ||
      pointsUseInput !== '' ||
      receivedInput !== '' ||
      splitCashInput !== '' ||
      splitReceivedInput !== '' ||
      criticalRefundAlert !== null);
  const { confirmDiscard, handleModalConfirmClose } = useDirtyFormGuard({
    isDirty,
    confirmTitle: '결제 취소 확인',
    confirmMessage: '결제를 중단하고 창을 닫으시겠습니까?',
  });

  const handleSafeClose = async () => {
    if (await confirmDiscard()) {
      onClose();
    }
  };

  const handleSubmit = async () => {
    if (saving) return;
    if (lines.length === 0) {
      onError(COPY.needItems);
      return;
    }
    if (pointsUseInput !== '' && Number(pointsUseInput) > maxPoints) {
      onError(COPY.pointsExceed);
      return;
    }
    if (selectedMethod === 'deposit') {
      if (!customer) {
        onError('예치금 결제를 위해 고객을 먼저 선택해 주세요.');
        return;
      }
      if (depositLoadError) {
        onError('예치금 잔액을 확인하지 못해 결제할 수 없습니다. 다시 시도해 주세요.');
        return;
      }
      if (depositBalance < payable) {
        onError(`예치금 잔액이 ${formatCurrency(payable - depositBalance)} 부족합니다.`);
        return;
      }
    }
    if (selectedMethod === 'cash' && receivedAmount > 0 && changeAmount < 0) {
      onError(`받은 금액이 ${formatCurrency(-changeAmount)} 부족합니다.`);
      return;
    }
    if (selectedMethod === 'split') {
      if (splitCashAmount <= 0) {
        onError('복합 결제 시 현금 결제액을 입력해 주세요.');
        return;
      }
      if (splitReceivedAmount > 0 && splitChangeAmount < 0) {
        onError(`현금 받은 금액이 ${formatCurrency(-splitChangeAmount)} 부족합니다.`);
        return;
      }
    }

    let shouldFinalize = false;
    await withLock(async () => {
      try {
        const items = buildSaleItems();
        const shortfalls = await saleService.checkStockShortfalls(organizationId, items);
        if (shortfalls.length > 0) {
          const detail = shortfalls
            .map((s) => COPY.stockShortLine(s.label, s.available, s.required))
            .join('\n');
          openConfirmDialog({
            title: COPY.stockShortTitle,
            message: COPY.stockShortMessage(detail),
            confirmText: COPY.stockShortConfirm,
            cancelText: COPY.cancel,
            isDestructive: true,
            onConfirm: () => {
              void finalizeSale();
            },
          });
          return;
        }
        shouldFinalize = true;
      } catch (err) {
        onError(err instanceof Error ? err.message : COPY.saleError);
      }
    });
    if (shouldFinalize) {
      await finalizeSale();
    }
  };

  const footer = (
    <div className="flex items-center justify-end gap-2 w-full">
      <Button
        type="button"
        variant="outline"
        size="touch"
        className="flex-1 sm:flex-none sm:min-w-[96px]"
        onClick={handleSafeClose}
      >
        {COPY.cancel}
      </Button>
      <Button
        type="button"
        variant="primary"
        size="touch"
        className="flex-[2] sm:flex-none sm:min-w-[140px]"
        onClick={() => void handleSubmit()}
        disabled={
          saving ||
          lines.length === 0 ||
          (selectedMethod === 'deposit' &&
            (!customer || Boolean(depositLoadError) || depositBalance < payable))
        }
        isLoading={saving}
      >
        {COPY.confirmSale}
      </Button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={COPY.checkoutTitle}
      maxWidth="md"
      intent="form"
      dirty={isDirty}
      confirmClose={handleModalConfirmClose}
      footer={footer}
    >
      <div className="p-4 sm:p-6 space-y-4">
        {criticalRefundAlert && (
          <AlertBanner variant="error" title="긴급: 예치금 자동 환불 실패">
            {criticalRefundAlert}
          </AlertBanner>
        )}

        <section className="space-y-2">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">
            {COPY.itemsLabel}
          </h3>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {lines.map((line) => (
              <li key={line.key} className="px-3 py-3">
                <p className="font-bold text-slate-900 text-sm">{line.productName}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {COPY.optionLabel}: {line.variantName ?? COPY.singleOption}
                </p>
                <div className="flex justify-between items-end mt-2 text-sm">
                  <span className="text-slate-600">
                    {COPY.qtyLabel}{' '}
                    <span className="font-bold tabular-nums">{line.quantity}</span>
                    {COPY.qtyUnit} · {formatCurrency(line.unitPrice)}
                    {Boolean(line.discountAmount && line.discountAmount > 0) && (
                      <span className="ml-1 text-xs text-rose-600 font-medium">
                        (-{formatCurrency(line.discountAmount)})
                      </span>
                    )}
                  </span>
                  <span className="font-bold tabular-nums text-slate-900">
                    {formatCurrency(cartLineAmount(line))}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex justify-between items-center pt-1">
            <span className="text-sm font-bold text-slate-700">{COPY.totalLabel}</span>
            <span className="text-lg font-bold tabular-nums text-teal-700">
              {formatCurrency(total)}
            </span>
          </div>
        </section>

        <SaleCustomerPicker
          organizationId={organizationId}
          customer={customer}
          onChange={setCustomer}
          onError={onError}
        />

        {pointsEnabled && (
          <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              {COPY.pointsSection}
            </h3>

            {!customer ? (
              <p className="text-sm text-slate-600">{COPY.pointsNeedCustomer}</p>
            ) : pointsLoading ? (
              <p className="text-sm text-slate-500">…</p>
            ) : maxPoints <= 0 ? (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">{COPY.pointsBalance}</span>
                  <span className="font-bold tabular-nums text-slate-900">
                    {pointBalance.toLocaleString('ko-KR')}
                    {COPY.pointsUnit}
                  </span>
                </div>
                <p className="text-slate-500">{COPY.pointsDisabled}</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">{COPY.pointsBalance}</span>
                  <span className="font-bold tabular-nums text-slate-900">
                    {pointBalance.toLocaleString('ko-KR')}
                    {COPY.pointsUnit}
                  </span>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-sm font-bold text-slate-700">{COPY.pointsUse}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={pointsUseInput}
                      onChange={(e) => handlePointsInput(e.target.value)}
                      placeholder={COPY.pointsUsePlaceholder}
                      disabled={!canUsePoints || saving}
                      className="flex-1 min-h-[48px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold tabular-nums text-slate-900 disabled:opacity-60"
                      aria-label={COPY.pointsUse}
                    />
                    <span className="text-sm font-bold text-slate-600 shrink-0">
                      {COPY.pointsUnit}
                    </span>
                  </div>
                </label>

                <p className="text-xs text-slate-500">{COPY.pointsHint}</p>

                <dl className="space-y-2 pt-1 border-t border-slate-200">
                  <div className="flex justify-between items-center text-sm">
                    <dt className="text-slate-600">{COPY.pointsUse}</dt>
                    <dd className="font-bold tabular-nums text-slate-900">
                      {pointsToUse.toLocaleString('ko-KR')}
                      {COPY.pointsUnit}
                    </dd>
                  </div>
                  <div className="flex justify-between items-center">
                    <dt className="text-sm font-bold text-slate-800">{COPY.pointsPayable}</dt>
                    <dd className="text-lg font-bold tabular-nums text-teal-700">
                      {formatCurrency(payable)}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </section>
        )}

        <section className="space-y-2">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide">
            {COPY.paymentMethod}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {POS_PAYMENT_OPTIONS.map((opt) => {
              const active = selectedMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedMethod(opt.id)}
                  className={`min-h-[48px] px-2 rounded-xl text-sm font-bold border cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSelectedMethod('split')}
              className={`min-h-[48px] px-3 rounded-xl text-sm font-bold border cursor-pointer transition-colors col-span-2 sm:col-span-4 whitespace-nowrap ${
                selectedMethod === 'split'
                  ? 'bg-teal-700 text-white border-teal-700 shadow-xs ring-2 ring-teal-300'
                  : 'bg-teal-50/50 text-teal-800 border-teal-200 hover:bg-teal-100/50'
              }`}
            >
              복합 결제 (현금+카드)
            </button>
          </div>
        </section>

        {selectedMethod === 'deposit' && (
          <DepositPaymentSection
            customer={customer}
            depositLoading={depositLoading}
            depositLoadError={depositLoadError}
            depositBalance={depositBalance}
            payable={payable}
          />
        )}

        {selectedMethod === 'cash' && (
          <CashCalculatorSection
            payable={payable}
            receivedInput={receivedInput}
            receivedAmount={receivedAmount}
            changeAmount={changeAmount}
            onChangeReceivedInput={setReceivedInput}
            onQuickCash={handleQuickCash}
          />
        )}

        {selectedMethod === 'split' && (
          <SplitPaymentSection
            payable={payable}
            splitCashInput={splitCashInput}
            splitCashAmount={splitCashAmount}
            splitCardAmount={splitCardAmount}
            splitReceivedInput={splitReceivedInput}
            splitReceivedAmount={splitReceivedAmount}
            splitChangeAmount={splitChangeAmount}
            onChangeSplitCashInput={setSplitCashInput}
            onChangeSplitReceivedInput={setSplitReceivedInput}
          />
        )}
      </div>
    </Modal>
  );
};
