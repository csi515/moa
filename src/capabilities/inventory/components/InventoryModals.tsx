import React, { useMemo, useState } from 'react';
import { showToast } from '@/shared/feedback/uiFeedback';
import { Button, Input, Modal } from '@/shared/components/ui';
import { todayIsoLocal, shiftDateIso } from '@/shared/utils/localDate';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import {
  allocateStockLotsFefo,
  formatPickingLocation,
  validateStockInLot,
  type InventoryItem,
  type StockLotItem,
  type WarehouseLocation,
} from '../domain/inventoryEngine';

export interface FefoStockOutModalProps {
  item: InventoryItem;
  lots: StockLotItem[];
  onClose: () => void;
  onDeducted: (
    allocatedLots: { lotNumber: string; allocatedQuantity: number }[],
    total: number
  ) => void;
}

export const FefoStockOutModal: React.FC<FefoStockOutModalProps> = ({
  item,
  lots,
  onClose,
  onDeducted,
}) => {
  const [requestQty, setRequestQty] = useState(5);

  const fefoResult = useMemo(() => {
    return allocateStockLotsFefo(lots, requestQty);
  }, [lots, requestQty]);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${item.name} 선입선출 출고`}
      description="FEFO (First Expired, First Out)"
      maxWidth="lg"
    >
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            출고 요청 수량 (개)
          </label>
          <Input
            type="number"
            inputSize="sm"
            min={1}
            max={item.currentStock}
            value={requestQty}
            onChange={(e) => setRequestQty(Math.max(1, Number(e.target.value) || 1))}
            className="font-mono"
          />
        </div>

        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
          <span className="text-xs font-bold text-slate-800">시스템 권고 출고 로트 순서</span>
          <div className="divide-y divide-slate-200/60">
            {fefoResult.allocatedLots.map((al) => (
              <div key={al.lotNumber} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-slate-800">{al.lotNumber}</span>
                  <span className="text-[11px] text-slate-400 ml-2">
                    (유효: {al.expiryDate})
                  </span>
                </div>
                <span className="font-bold text-blue-600 font-mono">
                  {al.allocatedQuantity}개 차감
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!fefoResult.isFullyAllocated}
            onClick={() => onDeducted(fefoResult.allocatedLots, fefoResult.totalAllocated)}
            className="bg-blue-600 hover:bg-blue-700"
          >
            권고 로트로 즉시 출고 확정
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export interface StockInLotModalProps {
  items: (InventoryItem & { location?: WarehouseLocation })[];
  onClose: () => void;
  onCreated: (lot: StockLotItem, targetItem: InventoryItem, inQty: number) => void;
}

export const StockInLotModal: React.FC<StockInLotModalProps> = ({
  items,
  onClose,
  onCreated,
}) => {
  const [selectedItemId, setSelectedItemId] = useState(items[0]?.id || '');
  const [lotNumber, setLotNumber] = useState(
    `LOT-${todayIsoLocal().slice(2).replace(/-/g, '')}-01`
  );
  const [expiryDate, setExpiryDate] = useState(shiftDateIso(todayIsoLocal(), 60));
  const [quantity, setQuantity] = useState('20');

  const isDirty =
    quantity !== '20' ||
    lotNumber.trim() !== `LOT-${todayIsoLocal().slice(2).replace(/-/g, '')}-01`;
  const { confirmDiscard } = useDirtyFormGuard({ isDirty });

  const handleSafeClose = async () => {
    if (await confirmDiscard()) {
      onClose();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const inQty = Number(quantity) || 0;
    const validation = validateStockInLot({
      lotNumber,
      expiryDate,
      quantity: inQty,
    });

    if (!validation.isValid) {
      showToast(validation.error || '입력값을 확인해주세요.', 'warning');
      return;
    }

    const targetItem = items.find((it) => it.id === selectedItemId);
    if (!targetItem) return;

    const newLot: StockLotItem = {
      id: `lot-${Date.now()}`,
      itemId: targetItem.id,
      lotNumber: lotNumber.trim(),
      expiryDate,
      quantity: inQty,
      locationName: formatPickingLocation(targetItem.location),
    };

    onCreated(newLot, targetItem, inQty);
  };

  return (
    <Modal isOpen onClose={handleSafeClose} title="신규 로트 정밀 입고" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">입고 대상 품목</label>
          <select
            value={selectedItemId}
            onChange={(e) => setSelectedItemId(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500"
          >
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.name} ({it.sku})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            로트 번호 (Lot Number)
          </label>
          <Input
            type="text"
            inputSize="sm"
            required
            value={lotNumber}
            onChange={(e) => setLotNumber(e.target.value)}
            placeholder="예: LOT-202610-01"
            className="font-mono"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              유효기간 (Expiry Date)
            </label>
            <Input
              type="date"
              inputSize="sm"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              입고 수량 (개)
            </label>
            <Input
              type="number"
              inputSize="sm"
              required
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="font-mono"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={handleSafeClose}>
            취소
          </Button>
          <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700">
            입고 처리 완료
          </Button>
        </div>
      </form>
    </Modal>
  );
};
