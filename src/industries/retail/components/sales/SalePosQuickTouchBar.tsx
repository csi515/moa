import type { FC } from 'react';
import { ChevronDown, ChevronUp, Package, PlusCircle } from 'lucide-react';
import { Button } from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';
import type { SaleCatalogItem } from '../../types/sale';

interface Props {
  items: SaleCatalogItem[];
  expanded: boolean;
  onToggleExpanded: () => void;
  onAddToCart: (item: SaleCatalogItem) => void;
}

export const SalePosQuickTouchBar: FC<Props> = ({
  items,
  expanded,
  onToggleExpanded,
  onAddToCart,
}) => {
  if (items.length === 0) return null;

  return (
    <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-2.5 space-y-1.5 shadow-2xs">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
          <Package className="w-3.5 h-3.5 text-teal-600" />
          자주 찾는 품목 빠른 터치 매대
          <span className="text-[10px] font-normal text-slate-400">({items.length}종)</span>
        </span>
        {items.length > 3 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onToggleExpanded}
            rightIcon={expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          >
            {expanded ? '접기' : '펼치기'}
          </Button>
        )}
      </div>

      {expanded ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 pt-1 animate-in fade-in duration-150">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onAddToCart(item)}
              className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-teal-400 hover:bg-teal-50/50 text-left transition-all shadow-2xs cursor-pointer flex flex-col justify-between min-h-[58px]"
            >
              <p className="text-xs font-bold text-slate-900 line-clamp-1">{item.productName}</p>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xs font-bold text-teal-700 tabular-nums">
                  {formatCurrency(item.unitPrice)}
                </span>
                <PlusCircle className="w-3.5 h-3.5 text-teal-600" />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onAddToCart(item)}
              className="shrink-0 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 text-left transition-all shadow-2xs cursor-pointer flex items-center gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate max-w-[130px]">
                  {item.productName}
                </p>
                <p className="text-[11px] font-bold text-teal-700 tabular-nums">
                  {formatCurrency(item.unitPrice)}
                </p>
              </div>
              <PlusCircle className="w-4 h-4 text-teal-600 shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
