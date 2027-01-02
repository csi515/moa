import type { FC, ReactNode } from 'react';
import { formatCurrency } from '@/utils/formatters';
import { StatusBadge } from '@/shared/components/ui';
import type { ProductListItem } from '../../types/product';
import { PRODUCT_LIST_COPY as COPY } from './productListCopy';

interface Props {
  items: ProductListItem[];
  canMutate: boolean;
  renderStockStatus: (item: ProductListItem) => ReactNode;
  renderActions: (item: ProductListItem) => ReactNode;
}

export const ProductListMobileCards: FC<Props> = ({
  items,
  canMutate,
  renderStockStatus,
  renderActions,
}) => (
  <ul className="space-y-2.5 md:hidden">
    {items.map((item) => (
      <li
        key={item.id}
        className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2 shadow-2xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-bold text-slate-900 text-sm truncate">{item.name}</p>
            {item.spec ? (
              <p className="text-xs text-slate-500 mt-0.5 truncate">{item.spec}</p>
            ) : null}
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {item.categoryName ? `${item.categoryName} · ` : ''}
              {COPY.optionBadge(item.variantCount)}
            </p>
          </div>
          <StatusBadge
            status={item.isActive ? 'success' : 'neutral'}
            size="sm"
            className="shrink-0"
          >
            {item.isActive ? COPY.statusActive : COPY.statusInactive}
          </StatusBadge>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <span className="font-black tabular-nums text-teal-700 text-base">
              {formatCurrency(item.price)}
            </span>
            <span className="text-slate-200">|</span>
            {renderStockStatus(item)}
          </div>
        </div>

        {canMutate ? <div className="pt-1">{renderActions(item)}</div> : null}
      </li>
    ))}
  </ul>
);
