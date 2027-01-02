import type { FC } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, FormField, FORM_CONTROL_CLASS } from '@/shared/components/ui';
import { PRODUCT_LIST_COPY as COPY } from './productListCopy';

export interface ProductVariantDraft {
  id?: string;
  key: string;
  name: string;
  sku: string;
  price: string;
  cost: string;
  initialStock?: string;
  isActive: boolean;
}

interface Props {
  variants: ProductVariantDraft[];
  editing: boolean;
  defaultPrice: string;
  onUpdateVariant: (key: string, patch: Partial<ProductVariantDraft>) => void;
  onRemoveVariant: (key: string) => void;
  onAddVariant: () => void;
}

export const ProductVariantListEditor: FC<Props> = ({
  variants,
  editing,
  defaultPrice,
  onUpdateVariant,
  onRemoveVariant,
  onAddVariant,
}) => (
  <div className="space-y-3">
    {variants.map((row, index) => (
      <div
        key={row.key}
        className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-500">옵션 {index + 1}</p>
          {variants.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="default"
              onClick={() => onRemoveVariant(row.key)}
              leftIcon={<Trash2 className="w-4 h-4" />}
              className="text-rose-600 hover:bg-rose-50"
            >
              {COPY.removeOption}
            </Button>
          )}
        </div>

        <FormField label={COPY.optionNameLabel} required>
          <input
            required
            value={row.name}
            onChange={(e) => onUpdateVariant(row.key, { name: e.target.value })}
            className={`${FORM_CONTROL_CLASS} min-h-[44px]`}
            placeholder="예: 빨강 / L"
          />
        </FormField>

        <FormField label={COPY.optionSkuLabel}>
          <input
            value={row.sku}
            onChange={(e) => onUpdateVariant(row.key, { sku: e.target.value })}
            className={`${FORM_CONTROL_CLASS} min-h-[44px]`}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField label={COPY.optionPriceLabel}>
            <input
              type="number"
              min={0}
              step={1}
              value={row.price}
              onChange={(e) => onUpdateVariant(row.key, { price: e.target.value })}
              className={`${FORM_CONTROL_CLASS} min-h-[44px]`}
              placeholder={defaultPrice || '기본가'}
            />
          </FormField>
          <FormField label={COPY.optionCostLabel}>
            <input
              type="number"
              min={0}
              step={1}
              value={row.cost}
              onChange={(e) => onUpdateVariant(row.key, { cost: e.target.value })}
              className={`${FORM_CONTROL_CLASS} min-h-[44px]`}
            />
          </FormField>
        </div>

        {!editing && (
          <FormField label={COPY.initialStockLabel} hint={COPY.initialStockHint}>
            <input
              type="number"
              min={0}
              step={1}
              value={row.initialStock || ''}
              onChange={(e) => onUpdateVariant(row.key, { initialStock: e.target.value })}
              className={`${FORM_CONTROL_CLASS} min-h-[44px] tabular-nums text-teal-700 bg-teal-50/30 border-teal-200`}
              placeholder="0"
            />
          </FormField>
        )}

        <label className="flex items-center gap-2 min-h-[44px] text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={row.isActive}
            onChange={(e) => onUpdateVariant(row.key, { isActive: e.target.checked })}
            className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          {COPY.optionActiveLabel}
        </label>
      </div>
    ))}

    <Button
      type="button"
      variant="outline"
      size="default"
      onClick={onAddVariant}
      leftIcon={<Plus className="w-4 h-4" />}
    >
      {COPY.addOption}
    </Button>
  </div>
);
