import type { FC } from 'react';
import { PauseCircle, Tag, Trash2 } from 'lucide-react';
import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';
import { formatCurrency } from '@/utils/formatters';
import type { SaleCartLine } from '../../types/sale';
import { SaleCartLineRow } from './SaleCartLineRow';
import { SALE_POS_COPY as COPY } from './salePosCopy';

interface Props {
  cart: SaleCartLine[];
  total: number;
  taxRate: number;
  taxMode: 'inclusive' | 'exclusive';
  taxGross: number;
  taxAmount: number;
  checkoutOpen: boolean;
  onSetQty: (key: string, qty: number) => void;
  onApplyLineDiscount: (key: string, discount: number) => void;
  onOpenTotalDiscount: () => void;
  onHoldCart: () => void;
  onClearCart: () => void;
  onCheckout: () => void;
}

export const SalePosDesktopCart: FC<Props> = ({
  cart,
  total,
  taxRate,
  taxMode,
  taxGross,
  taxAmount,
  onSetQty,
  onApplyLineDiscount,
  onOpenTotalDiscount,
  onHoldCart,
  onClearCart,
  onCheckout,
}) => (
  <section className="hidden md:block lg:col-span-5 shrink-0 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 lg:sticky lg:top-0">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <h2 className="font-bold text-slate-900">{COPY.cartTitle}</h2>
        <span className="text-xs font-bold text-slate-500">{COPY.cartCount(cart.length)}</span>
      </div>
      {cart.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onOpenTotalDiscount}
            leftIcon={<Tag className="w-3 h-3" />}
          >
            전체 할인
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onHoldCart}
            leftIcon={<PauseCircle className="w-3 h-3" />}
          >
            주문 보류
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClearCart}
            leftIcon={<Trash2 className="w-3 h-3" />}
          >
            비우기
          </Button>
        </div>
      )}
    </div>

    {cart.length === 0 ? (
      <p className="text-sm text-slate-400 py-4 text-center">{COPY.cartEmpty}</p>
    ) : (
      <ul className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
        {cart.map((line) => (
          <li key={line.key}>
            <SaleCartLineRow
              line={line}
              onDecrease={() => onSetQty(line.key, line.quantity - 1)}
              onIncrease={() => onSetQty(line.key, line.quantity + 1)}
              onRemove={() => onSetQty(line.key, 0)}
              onApplyDiscount={(discount) => onApplyLineDiscount(line.key, discount)}
            />
          </li>
        ))}
      </ul>
    )}

    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
      <span className="font-bold text-slate-700">{COPY.totalLabel}</span>
      <div className="text-right">
        <span className="text-xl font-bold tabular-nums text-teal-700">
          {formatCurrency(taxRate > 0 && taxMode === 'exclusive' ? taxGross : total)}
        </span>
        {taxRate > 0 && (
          <p className="text-[11px] text-slate-500 tabular-nums">
            세액 {formatCurrency(taxAmount)} ({taxMode === 'inclusive' ? '내세' : '외세'}{' '}
            {Math.round(taxRate * 1000) / 10}%)
          </p>
        )}
      </div>
    </div>
    <div className="pt-1">
      <Button
        type="button"
        variant="primary"
        size="touch"
        className="w-full justify-center font-bold"
        disabled={cart.length === 0}
        onClick={onCheckout}
      >
        {COPY.checkout}
      </Button>
    </div>
  </section>
);

export const SalePosMobileCartBar: FC<Props> = ({
  cart,
  total,
  checkoutOpen,
  onSetQty,
  onApplyLineDiscount,
  onOpenTotalDiscount,
  onHoldCart,
  onCheckout,
}) => (
  <div
    className={cn(
      'md:hidden fixed left-0 right-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-sm shadow-[0_-4px_20px_rgba(15,23,42,0.08)]',
      checkoutOpen ? 'hidden' : ''
    )}
  >
    {cart.length > 0 && (
      <div className="max-h-[35vh] overflow-y-auto px-4 pt-3 space-y-2 border-b border-slate-100">
        <div className="flex items-center justify-between pb-1">
          <span className="text-xs font-bold text-slate-600">장바구니 품목</span>
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="default" onClick={onOpenTotalDiscount}>
              전체할인
            </Button>
            <Button type="button" variant="ghost" size="default" onClick={onHoldCart}>
              보류
            </Button>
          </div>
        </div>
        {cart.map((line) => (
          <div key={line.key}>
            <SaleCartLineRow
              line={line}
              compact
              onDecrease={() => onSetQty(line.key, line.quantity - 1)}
              onIncrease={() => onSetQty(line.key, line.quantity + 1)}
              onRemove={() => onSetQty(line.key, 0)}
              onApplyDiscount={(discount) => onApplyLineDiscount(line.key, discount)}
            />
          </div>
        ))}
      </div>
    )}
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold text-slate-500">
          {cart.length === 0 ? COPY.cartEmpty : COPY.cartCount(cart.length)}
        </p>
        <p className="text-lg font-bold tabular-nums text-slate-900 truncate">
          {formatCurrency(total)}
        </p>
      </div>
      <Button
        type="button"
        variant="primary"
        size="touch"
        disabled={cart.length === 0}
        onClick={onCheckout}
      >
        {COPY.checkout}
      </Button>
    </div>
  </div>
);
