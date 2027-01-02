import type { FC } from 'react';
import { Banknote, Calculator, Wallet } from 'lucide-react';
import type { CustomerSearchResult } from '@/core/customer/services/customerLinkService';
import { AlertBanner } from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';

interface DepositSectionProps {
  customer: CustomerSearchResult | null;
  depositLoading: boolean;
  depositLoadError: string | null;
  depositBalance: number;
  payable: number;
}

export const DepositPaymentSection: FC<DepositSectionProps> = ({
  customer,
  depositLoading,
  depositLoadError,
  depositBalance,
  payable,
}) => (
  <section className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/40 p-4">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 uppercase tracking-wide">
        <Wallet className="w-4 h-4 text-teal-600" />
        <span>예치금 / 선입금 잔액 결제</span>
      </div>
      <span className="text-xs font-bold text-slate-500">
        결제 예정: {formatCurrency(payable)}
      </span>
    </div>

    {!customer ? (
      <AlertBanner variant="warning">
        예치금 결제를 진행하려면 상단에서 <strong>고객을 먼저 선택</strong>해 주세요.
      </AlertBanner>
    ) : depositLoading ? (
      <p className="text-sm text-slate-500 py-2">예치금 잔액 조회 중…</p>
    ) : depositLoadError ? (
      <AlertBanner variant="error" title="예치금 잔액 조회 실패">
        {depositLoadError}
      </AlertBanner>
    ) : (
      <div className="space-y-2">
        <div className="p-3 rounded-xl bg-white border border-teal-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">{customer.name} 님의 보유 예치금</p>
            <p className="text-xs text-slate-400 mt-0.5">결제 시 잔액에서 즉시 차감됩니다</p>
          </div>
          <p className="text-lg font-black tabular-nums text-teal-700">
            {formatCurrency(depositBalance)}
          </p>
        </div>

        <div
          className={`p-3 rounded-xl flex items-center justify-between text-xs sm:text-sm font-bold ${
            depositBalance >= payable
              ? 'bg-emerald-100/80 border border-emerald-300 text-emerald-900'
              : 'bg-rose-100/80 border border-rose-300 text-rose-900'
          }`}
        >
          <span>{depositBalance >= payable ? '결제 후 잔액' : '예치금 부족액'}</span>
          <span className="text-sm sm:text-base tabular-nums">
            {depositBalance >= payable
              ? formatCurrency(depositBalance - payable)
              : `${formatCurrency(payable - depositBalance)} 부족`}
          </span>
        </div>
      </div>
    )}
  </section>
);

interface CashCalculatorSectionProps {
  payable: number;
  receivedInput: string;
  receivedAmount: number;
  changeAmount: number;
  onChangeReceivedInput: (val: string) => void;
  onQuickCash: (amount: number, isAddition?: boolean) => void;
}

export const CashCalculatorSection: FC<CashCalculatorSectionProps> = ({
  payable,
  receivedInput,
  receivedAmount,
  changeAmount,
  onChangeReceivedInput,
  onQuickCash,
}) => (
  <section className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/40 p-4">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 uppercase tracking-wide">
        <Calculator className="w-4 h-4 text-teal-600" />
        <span>현금 계산기 (거스름돈 자동 계산)</span>
      </div>
      <span className="text-xs font-bold text-slate-500">
        결제 예정: {formatCurrency(payable)}
      </span>
    </div>

    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1">고객에게 받은 금액</label>
      <div className="relative">
        <input
          type="text"
          inputMode="numeric"
          value={receivedInput ? Number(receivedInput).toLocaleString('ko-KR') : ''}
          onChange={(e) => onChangeReceivedInput(e.target.value.replace(/[^\d]/g, ''))}
          placeholder="받은 금액 입력"
          className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 pr-10 text-base font-bold tabular-nums text-slate-900 focus:outline-teal-600"
        />
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
          원
        </span>
      </div>
    </div>

    <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
      <button
        type="button"
        onClick={() => onQuickCash(payable)}
        className="min-h-[42px] px-2 py-2 rounded-xl bg-teal-600 text-white text-xs sm:text-sm font-bold hover:bg-teal-700 cursor-pointer text-center shadow-2xs"
      >
        딱맞게
      </button>
      <button
        type="button"
        onClick={() => onQuickCash(10000)}
        className="min-h-[42px] px-2 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm font-bold hover:bg-slate-100 cursor-pointer text-center shadow-2xs"
      >
        1만원
      </button>
      <button
        type="button"
        onClick={() => onQuickCash(50000)}
        className="min-h-[42px] px-2 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm font-bold hover:bg-slate-100 cursor-pointer text-center shadow-2xs"
      >
        5만원
      </button>
      <button
        type="button"
        onClick={() => onQuickCash(1000, true)}
        className="min-h-[42px] px-2 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-100 cursor-pointer text-center shadow-2xs"
      >
        +1천
      </button>
      <button
        type="button"
        onClick={() => onQuickCash(5000, true)}
        className="min-h-[42px] px-2 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-100 cursor-pointer text-center shadow-2xs"
      >
        +5천
      </button>
      <button
        type="button"
        onClick={() => onQuickCash(10000, true)}
        className="min-h-[42px] px-2 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-100 cursor-pointer text-center shadow-2xs"
      >
        +1만
      </button>
      <button
        type="button"
        onClick={() => onChangeReceivedInput('')}
        className="col-span-3 sm:col-span-1 min-h-[42px] px-2 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-xs sm:text-sm font-semibold hover:bg-slate-200 cursor-pointer text-center"
      >
        초기화
      </button>
    </div>

    {receivedAmount > 0 && (
      <div
        className={`p-3 rounded-xl flex items-center justify-between text-sm font-bold ${
          changeAmount >= 0
            ? 'bg-emerald-100/80 border border-emerald-300 text-emerald-900'
            : 'bg-amber-100/80 border border-amber-300 text-amber-900'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <Banknote className="w-4 h-4" />
          <span>{changeAmount >= 0 ? '거슬러 줄 금액' : '부족한 금액'}</span>
        </div>
        <span className="text-base tabular-nums">
          {changeAmount >= 0
            ? formatCurrency(changeAmount)
            : `${formatCurrency(-changeAmount)} 부족`}
        </span>
      </div>
    )}
  </section>
);

interface SplitPaymentSectionProps {
  payable: number;
  splitCashInput: string;
  splitCashAmount: number;
  splitCardAmount: number;
  splitReceivedInput: string;
  splitReceivedAmount: number;
  splitChangeAmount: number;
  onChangeSplitCashInput: (val: string) => void;
  onChangeSplitReceivedInput: (val: string) => void;
}

export const SplitPaymentSection: FC<SplitPaymentSectionProps> = ({
  payable,
  splitCashInput,
  splitCashAmount,
  splitCardAmount,
  splitReceivedInput,
  splitReceivedAmount,
  splitChangeAmount,
  onChangeSplitCashInput,
  onChangeSplitReceivedInput,
}) => (
  <section className="space-y-3 rounded-2xl border border-teal-300 bg-teal-50/50 p-4">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 uppercase tracking-wide">
        <Calculator className="w-4 h-4 text-teal-600" />
        <span>복합 결제 (현금 수납 + 카드 분할)</span>
      </div>
      <span className="text-xs font-bold text-teal-900">
        총 결제액: {formatCurrency(payable)}
      </span>
    </div>

    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1">1. 현금 결제 분할액</label>
      <div className="relative">
        <input
          type="text"
          inputMode="numeric"
          value={splitCashInput ? Number(splitCashInput).toLocaleString('ko-KR') : ''}
          onChange={(e) => onChangeSplitCashInput(e.target.value.replace(/[^\d]/g, ''))}
          placeholder="현금으로 받을 금액"
          className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 pr-10 text-base font-bold tabular-nums text-slate-900 focus:outline-teal-600"
        />
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
          원
        </span>
      </div>
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {['5000', '10000', '20000', '50000'].map((val) => (
        <button
          key={val}
          type="button"
          onClick={() => onChangeSplitCashInput(val)}
          className="min-h-[42px] px-2 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm font-bold hover:bg-slate-100 cursor-pointer text-center shadow-2xs"
        >
          {val === '5000' ? '5천원' : `${Number(val) / 10000}만원`}
        </button>
      ))}
    </div>

    <div className="p-3 rounded-xl bg-white border border-teal-200 flex items-center justify-between">
      <div>
        <p className="text-xs font-bold text-slate-500">2. 카드 단말기 승인 요청액</p>
        <p className="text-xs text-slate-400 mt-0.5">외부 카드단말기에 아래 금액을 긁어주세요</p>
      </div>
      <p className="text-lg font-black tabular-nums text-teal-700">
        {formatCurrency(splitCardAmount)}
      </p>
    </div>

    {splitCashAmount > 0 && (
      <div className="pt-2 border-t border-teal-200/60 space-y-2">
        <label className="block text-xs font-bold text-slate-600">
          고객에게 실제로 받은 현금 (거스름돈 계산)
        </label>
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            value={splitReceivedInput ? Number(splitReceivedInput).toLocaleString('ko-KR') : ''}
            onChange={(e) => onChangeSplitReceivedInput(e.target.value.replace(/[^\d]/g, ''))}
            placeholder={`현금 수납액: ${formatCurrency(splitCashAmount)}`}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 pr-10 text-sm font-bold tabular-nums text-slate-900 focus:outline-teal-600"
          />
          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
            원
          </span>
        </div>

        {splitReceivedAmount > 0 && (
          <div
            className={`p-2.5 rounded-xl flex items-center justify-between text-xs font-bold ${
              splitChangeAmount >= 0
                ? 'bg-emerald-100/90 text-emerald-900 border border-emerald-300'
                : 'bg-rose-100/90 text-rose-900 border border-rose-300'
            }`}
          >
            <span>{splitChangeAmount >= 0 ? '현금 거스름돈' : '현금 부족액'}</span>
            <span className="text-sm tabular-nums">
              {splitChangeAmount >= 0
                ? formatCurrency(splitChangeAmount)
                : `${formatCurrency(-splitChangeAmount)} 부족`}
            </span>
          </div>
        )}
      </div>
    )}
  </section>
);
