import React, { useEffect, useMemo } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { StorageService } from '@/services/storage';
import { useApp } from '@/context/AppContext';
import { useOptionalOrganization } from '@/core/organizations/OrganizationProvider';
import { useTenantCustomers } from '@/core/query/useTenantEntities';
import { textbookCoreStock } from '@/industries/piano/services/textbookCoreStock';
import type { PaymentMethod } from '@/capabilities/billing/finance/billingLedgerTypes';
import {
  CommerceCatalogSalesView,
  type CommerceAcademySettings,
  type CommerceCatalogDeps,
  type CommercePaymentMethod,
} from '@/capabilities/commerce';

/**
 * 피아노 교재 관리·판매·재고 뷰
 * - 공통 CommerceCatalogSalesView(commerce Capability)에 StorageService·AppContext·textbookCoreStock 어댑터 주입
 */
export const TextbookManagementView: React.FC = () => {
  const { openConfirmDialog, showToast, triggerRefresh, setActiveTab, academySettings } = useApp() as ReturnType<typeof useApp> & {
    academySettings?: CommerceAcademySettings;
  };
  const org = useOptionalOrganization();
  const { data: customers } = useTenantCustomers(org?.currentOrganization?.id);

  const deps = useMemo<CommerceCatalogDeps>(
    () => ({
      showToast,
      openConfirmDialog,
      triggerRefresh,
      setActiveTab,
      academySettings,
      getCustomers: () => customers,
      getItems: () => StorageService.getTextbooks(),
      getActiveItems: () =>
        StorageService.getActiveTextbooks
          ? StorageService.getActiveTextbooks()
          : StorageService.getTextbooks().filter((t) => t.isForSale !== false),
      getSales: () => StorageService.getTextbookSales(),
      getSaleById: (id) => StorageService.getTextbookSaleById(id),
      getPayments: () => StorageService.getTextbookPayments(),
      getPaymentsBySaleId: (saleId) => StorageService.getPaymentsBySaleId(saleId),
      getInventoryTransactions: () => StorageService.getTextbookInventoryTransactions(),
      listStockHistory:
        typeof StorageService.listTextbookStockHistory === 'function'
          ? () => StorageService.listTextbookStockHistory()
          : undefined,
      syncAllStockMirrors: textbookCoreStock.isAvailable()
        ? () => textbookCoreStock.syncAllStockMirrors()
        : undefined,
      refreshFromDb:
        typeof StorageService.refreshTextbookCommerceFromDb === 'function'
          ? () => StorageService.refreshTextbookCommerceFromDb()
          : undefined,
      subscribe: (cb) => StorageService.subscribe(cb),
      saveItem: (data) => StorageService.saveTextbook(data),
      setItemForSale: (id, isForSale) => StorageService.setTextbookForSale(id, isForSale),
      createSale: (params) =>
        StorageService.createSale({
          ...params,
          paymentMethod: (params.paymentMethod ?? null) as PaymentMethod | null,
        }),
      cancelSale: (saleId, reason) => StorageService.cancelSale(saleId, reason),
      recordPayment: (saleId, amount, method: CommercePaymentMethod, date, memo) =>
        StorageService.recordTextbookPayment(
          saleId,
          amount,
          method as Parameters<typeof StorageService.recordTextbookPayment>[2],
          date,
          memo
        ),
      adjustStock: (itemId, delta, type, memo) => StorageService.adjustStock(itemId, delta, type, memo),
    }),
    [openConfirmDialog, showToast, triggerRefresh, setActiveTab, academySettings, customers]
  );

  useEffect(() => {
    if (isSupabaseConfigured() && typeof StorageService.refreshTextbookCommerceFromDb === 'function') {
      void StorageService.refreshTextbookCommerceFromDb();
    }
  }, []);

  return (
    <div className={DESKTOP_CONTAINERS.wide}>
      <CommerceCatalogSalesView deps={deps} />
    </div>
  );
};
