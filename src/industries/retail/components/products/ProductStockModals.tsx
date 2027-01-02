import type { FC } from 'react';
import type { StockLocation } from '@/capabilities/commerce/stock';
import type { ProductCategory, ProductListItem } from '../../types/product';
import type { InventoryStockRow } from '../../types/inventory';
import { ProductFormModal } from './ProductFormModal';
import { ProductBulkImportModal } from './ProductBulkImportModal';
import { PRODUCT_LIST_COPY as COPY } from './productListCopy';
import { StockInboundModal } from '../inventory/StockInboundModal';
import { StockAdjustmentModal } from '../inventory/StockAdjustmentModal';
import { StockTransferModal } from '../inventory/StockTransferModal';
import { StocktakeAuditModal } from '../inventory/StocktakeAuditModal';
import { INVENTORY_LIST_COPY as INV_COPY } from '../inventory/inventoryListCopy';

interface ProductStockModalsProps {
  orgId: string;
  categories: ProductCategory[];
  locations: StockLocation[];
  stockRows: InventoryStockRow[];
  selectedLocationId: string | null;
  transferFromLocationId: string;
  requireSizeColorVariants: boolean;
  formOpen: boolean;
  editing: ProductListItem | null;
  bulkImportOpen: boolean;
  inboundOpen: boolean;
  inboundInitial: InventoryStockRow | null;
  adjustOpen: boolean;
  adjustInitial: InventoryStockRow | null;
  transferOpen: boolean;
  transferInitial: InventoryStockRow | null;
  stocktakeOpen: boolean;
  inboundLocationName: string;
  onCloseForm: () => void;
  onCloseBulkImport: () => void;
  onCloseInbound: () => void;
  onCloseAdjust: () => void;
  onCloseTransfer: () => void;
  onCloseStocktake: () => void;
  onReload: () => Promise<void> | void;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const ProductStockModals: FC<ProductStockModalsProps> = ({
  orgId,
  categories,
  locations,
  stockRows,
  selectedLocationId,
  transferFromLocationId,
  requireSizeColorVariants,
  formOpen,
  editing,
  bulkImportOpen,
  inboundOpen,
  inboundInitial,
  adjustOpen,
  adjustInitial,
  transferOpen,
  transferInitial,
  stocktakeOpen,
  inboundLocationName,
  onCloseForm,
  onCloseBulkImport,
  onCloseInbound,
  onCloseAdjust,
  onCloseTransfer,
  onCloseStocktake,
  onReload,
  showToast,
}) => (
  <>
    <ProductFormModal
      isOpen={formOpen}
      organizationId={orgId}
      categories={categories}
      editing={editing}
      requireSizeColorVariants={requireSizeColorVariants}
      onClose={onCloseForm}
      onSaved={() => {
        showToast(editing ? '상품이 수정되었습니다.' : '상품이 등록되었습니다.', 'success');
        void onReload();
      }}
      onError={(message) => showToast(message, 'error')}
    />

    <ProductBulkImportModal
      isOpen={bulkImportOpen}
      organizationId={orgId}
      onClose={onCloseBulkImport}
      onSuccess={() => {
        showToast('상품 일괄 등록이 완료되었습니다.', 'success');
        void onReload();
      }}
    />

    <StockInboundModal
      isOpen={inboundOpen}
      organizationId={orgId}
      stockRows={stockRows}
      initialRow={inboundInitial}
      stockLocationId={selectedLocationId}
      onClose={onCloseInbound}
      onCompleted={(quantityAfter) => {
        showToast(COPY.inboundDoneAt(inboundLocationName, quantityAfter), 'success');
        void onReload();
      }}
      onError={(msg) => showToast(msg, 'error')}
    />

    <StockAdjustmentModal
      isOpen={adjustOpen}
      organizationId={orgId}
      stockRows={stockRows}
      initialRow={adjustInitial}
      stockLocationId={selectedLocationId}
      onClose={onCloseAdjust}
      onCompleted={(delta, quantityAfter) => {
        showToast(INV_COPY.adjustDone(delta, quantityAfter), 'success');
        void onReload();
      }}
      onError={(msg) => showToast(msg, 'error')}
    />

    {transferFromLocationId ? (
      <StockTransferModal
        isOpen={transferOpen}
        organizationId={orgId}
        stockRows={stockRows}
        locations={locations}
        initialRow={transferInitial}
        fromLocationId={transferFromLocationId}
        onClose={onCloseTransfer}
        onCompleted={() => {
          showToast(INV_COPY.transferDone, 'success');
          void onReload();
        }}
        onError={(msg) => showToast(msg, 'error')}
      />
    ) : null}

    <StocktakeAuditModal
      isOpen={stocktakeOpen}
      organizationId={orgId}
      stockRows={stockRows}
      stockLocationId={selectedLocationId}
      onClose={onCloseStocktake}
      onCompleted={(adjustedCount) => {
        showToast(
          `재고 실사가 완료되었습니다. (${adjustedCount}개 품목 오차 재고 조정 완료)`,
          'success'
        );
        void onReload();
      }}
      onError={(msg) => showToast(msg, 'error')}
    />
  </>
);
