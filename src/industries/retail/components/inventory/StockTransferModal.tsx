import { useEffect, useMemo, useState, type FormEvent, type FC } from 'react';
import { Modal } from '@/shared/components';
import { Button, FormField, Select } from '@/shared/components/ui';
import { useAsyncLock } from '@/shared/hooks';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import { inventoryService } from '../../services/inventoryService';
import type { InventoryStockRow } from '../../types/inventory';
import type { StockLocation } from '@/capabilities/commerce/stock';
import { INVENTORY_LIST_COPY as COPY } from './inventoryListCopy';

interface Props {
  isOpen: boolean;
  organizationId: string;
  stockRows: InventoryStockRow[];
  locations: StockLocation[];
  fromLocationId: string;
  initialRow?: InventoryStockRow | null;
  onClose: () => void;
  onCompleted: () => void;
  onError: (message: string) => void;
}

export const StockTransferModal: FC<Props> = ({
  isOpen,
  organizationId,
  stockRows,
  locations,
  fromLocationId,
  initialRow,
  onClose,
  onCompleted,
  onError,
}) => {
  const [rowKey, setRowKey] = useState('');
  const [toLocationId, setToLocationId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [memo, setMemo] = useState('');
  const { withLock, isLocked: saving } = useAsyncLock();

  const toOptions = useMemo(
    () => locations.filter((loc) => loc.id !== fromLocationId),
    [locations, fromLocationId]
  );

  const selectedRow = useMemo(
    () => stockRows.find((r) => r.key === rowKey) ?? null,
    [stockRows, rowKey]
  );

  useEffect(() => {
    if (!isOpen) return;
    setRowKey(initialRow?.key || stockRows[0]?.key || '');
    setToLocationId(toOptions[0]?.id || '');
    setQuantity('');
    setMemo('');
  }, [isOpen, initialRow, stockRows, toOptions]);

  const isDirty = isOpen && (quantity.trim() !== '' || memo.trim() !== '');
  const { confirmDiscard, handleModalConfirmClose } = useDirtyFormGuard({
    isDirty,
    confirmTitle: '재고 이동 중단 확인',
    confirmMessage: '입력한 이동 내역을 버리고 창을 닫으시겠습니까?',
  });

  const handleSafeClose = async () => {
    if (await confirmDiscard()) {
      onClose();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!selectedRow) {
      onError(COPY.transferNeedProduct);
      return;
    }
    if (!toLocationId) {
      onError(COPY.transferNeedTo);
      return;
    }
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      onError(COPY.transferNeedQty);
      return;
    }

    await withLock(async () => {
      try {
        await inventoryService.transferBetweenLocations({
          organizationId,
          productId: selectedRow.productId,
          variantId: selectedRow.variantId,
          fromLocationId,
          toLocationId,
          quantity: qty,
          reason: memo.trim() || null,
        });
        onCompleted();
        onClose();
      } catch (err) {
        onError(err instanceof Error ? err.message : COPY.transferError);
      }
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={COPY.transferTitle}
      maxWidth="md"
      intent="form"
      dirty={isDirty}
      confirmClose={handleModalConfirmClose}
    >
      <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
        <p className="text-xs text-slate-500">{COPY.transferHint}</p>

        <FormField label={COPY.transferProduct} required>
          <Select
            required
            value={rowKey}
            onChange={(e) => setRowKey(e.target.value)}
            aria-label={COPY.transferProduct}
          >
            {stockRows.map((row) => (
              <option key={row.key} value={row.key}>
                {row.variantName
                  ? `${row.productName} (${row.variantName})`
                  : row.productName}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label={COPY.transferTo} required>
          <Select
            required
            value={toLocationId}
            onChange={(e) => setToLocationId(e.target.value)}
            aria-label={COPY.transferTo}
          >
            {toOptions.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
                {loc.code === 'central' ? ' (중앙)' : ''}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label={COPY.transferQty} required>
          <input
            type="number"
            min={1}
            step={1}
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            placeholder={
              selectedRow != null
                ? `${COPY.inboundCurrentQty}: ${selectedRow.quantity}`
                : undefined
            }
          />
        </FormField>

        <FormField label={COPY.inboundMemo}>
          <input
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            placeholder={COPY.transferMemoPlaceholder}
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="touch" onClick={handleSafeClose}>
            취소
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="touch"
            disabled={saving || toOptions.length === 0}
            isLoading={saving}
          >
            {saving ? COPY.inboundSaving : COPY.transferSubmit}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
