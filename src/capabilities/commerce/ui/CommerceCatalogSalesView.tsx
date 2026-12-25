import { Button } from '@/shared/components/ui/Button';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { cn } from '@/shared/lib/utils';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import type { Textbook, TextbookSale, TextbookPayment, TextbookInventoryTransaction } from '@/capabilities/commerce/textbookTypes';
import { BookOpen, ShoppingBag, Plus } from 'lucide-react';
import { PageHeader } from '@/shared/components';
import { useTerminology } from '@/core/terminology';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { STORAGE_KEYS } from '@/services/adapters/storageKeys';
import { yearMonthLocal } from '@/shared/utils/localDate';
import type { CommerceCatalogDeps } from './commerceCatalogDeps';

import { TextbookFormModal } from './TextbookFormModal';
import { NewSaleModal } from './NewSaleModal';
import { TextbookPaymentModal } from './TextbookPaymentModal';
import { StockAdjustModal } from './StockAdjustModal';
import { TextbookReceiptModal } from './TextbookReceiptModal';
import { SubTab } from './textbookViewTypes';
import { TextbookSummaryCards } from './tabs/TextbookSummaryCards';
import { TextbookSubTabNav } from './tabs/TextbookSubTabNav';
import { TextbookInventoryTab } from './tabs/TextbookInventoryTab';
import { TextbookSalesTab } from './tabs/TextbookSalesTab';
import { TextbookHistoryTab } from './tabs/TextbookHistoryTab';

export interface CommerceCatalogSalesViewProps {
  deps: CommerceCatalogDeps;
}

export const CommerceCatalogSalesView: React.FC<CommerceCatalogSalesViewProps> = ({ deps }) => {
  const {
    openConfirmDialog,
    showToast,
    triggerRefresh,
    academySettings,
    getItems,
    getSales,
    getSaleById,
    getPayments,
    getPaymentsBySaleId,
    getInventoryTransactions,
    listStockHistory,
    syncAllStockMirrors,
    refreshFromDb,
    subscribe,
    saveItem,
    setItemForSale,
    cancelSale,
  } = deps;
  const { t } = useTerminology();
  const customerWord = t('customer.singular', '고객');
  // 교재 domain만 — 학생/예약 변경으로 loadData 재실행 방지
  const refreshKey = useStorageRefresh('textbooks');

  const [activeSubTab, setActiveSubTab] = useState<SubTab>('inventory');
  const [focusLowStock, setFocusLowStock] = useState(false);

  // Data states
  const [textbooks, setTextbooks] = useState<Textbook[]>([]);
  const [sales, setSales] = useState<TextbookSale[]>([]);
  const [payments, setPayments] = useState<TextbookPayment[]>([]);
  const [transactions, setTransactions] = useState<TextbookInventoryTransaction[]>([]);

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingTextbook, setEditingTextbook] = useState<Textbook | null>(null);

  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [saleStudentId, setSaleStudentId] = useState<string | undefined>();
  const [saleTextbookId, setSaleTextbookId] = useState<string | undefined>();

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedSaleForPayment, setSelectedSaleForPayment] = useState<TextbookSale | null>(null);

  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [selectedTextbookForStock, setSelectedTextbookForStock] = useState<Textbook | null>(null);

  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [receiptSale, setReceiptSale] = useState<TextbookSale | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<TextbookPayment | undefined>();

  const loadSeqRef = useRef(0);

  const syncFromLocalCache = () => {
    setTextbooks(getItems());
    setSales(getSales());
    setPayments(getPayments());
    setTransactions(getInventoryTransactions());
  };

  const loadData = async () => {
    const seq = ++loadSeqRef.current;
    // 캐시된 교재·판매·수납 데이터를 즉시 반영해 초기 0건 깜빡임 방지
    setTextbooks(getItems());
    setSales(getSales());
    setPayments(getPayments());
    if (syncAllStockMirrors) {
      try {
        await syncAllStockMirrors();
      } catch {
        // 미러 실패 시 로컬 값으로 표시
      }
    }
    try {
      if (refreshFromDb) {
        await refreshFromDb();
      }
    } catch {
      // DB 조회 실패 시 캐시/legacy로 표시
    }
    if (seq !== loadSeqRef.current) return;
    setTextbooks(getItems());
    setSales(getSales());
    setPayments(getPayments());
    try {
      const history = listStockHistory ? await listStockHistory() : getInventoryTransactions();
      if (seq !== loadSeqRef.current) return;
      setTransactions(history);
    } catch {
      if (seq !== loadSeqRef.current) return;
      setTransactions(getInventoryTransactions());
    }
  };

  useEffect(() => {
    void loadData();
    const unsubscribe = subscribe((changedKey) => {
      if (
        changedKey === '*' ||
        changedKey === STORAGE_KEYS.TEXTBOOKS ||
        changedKey === STORAGE_KEYS.TEXTBOOK_SALES ||
        changedKey === STORAGE_KEYS.TEXTBOOK_PAYMENTS ||
        changedKey === STORAGE_KEYS.TEXTBOOK_INVENTORY_TRANSACTIONS
      ) {
        // subscribe 콜백에서 다시 DB fetch(loadData)를 호출하면 setItem → notifyListeners 무한 루프가 발생하므로 로컬 캐시만 반영
        syncFromLocalCache();
      }
    });
    const saleModalDeps = useMemo(
    () => ({
      ...deps,
      getActiveItems: () => textbooks.filter((t) => t.isForSale !== false),
    }),
    [deps, textbooks]
  );

  return () => unsubscribe();
  }, [refreshKey]);

  const currentYM = yearMonthLocal();
  const stats = useMemo(() => {
    const monthlySales = sales.filter((s) => s.saleDate.startsWith(currentYM));
    const monthlySaleAmount = monthlySales.reduce((sum, s) => sum + s.totalAmount, 0);
    const monthlyBooksSold = monthlySales.reduce((sum, s) => sum + s.quantity, 0);

    const monthlyPayments = payments.filter((p) => p.paymentDate.startsWith(currentYM));
    const monthlyPaidAmount = monthlyPayments.reduce((sum, p) => sum + p.amount, 0);

    const unpaidSales = sales.filter((s) => s.status === 'unpaid' || s.status === 'partial');
    const totalUnpaidAmount = unpaidSales.reduce((sum, s) => sum + s.unpaidAmount, 0);
    const unpaidStudentsCount = new Set(unpaidSales.map((s) => s.studentId)).size;

    const lowStockBooksCount = textbooks.filter(
      (t) => t.isForSale !== false && t.stock <= t.minStock
    ).length;

    return {
      monthlySaleAmount,
      monthlyPaidAmount,
      totalSalesAmount: monthlySaleAmount,
      totalPaidAmount: monthlyPaidAmount,
      totalUnpaidAmount,
      unpaidStudentsCount,
      monthlyBooksSold,
      lowStockBooksCount,
    };
  }, [textbooks, sales, payments, currentYM]);

  const unpaidSalesCount = useMemo(
    () => sales.filter((s) => s.unpaidAmount > 0 && !s.billingInvoiceId).length,
    [sales]
  );

  const handleDeactivateTextbook = (id: string, title: string) => {
    openConfirmDialog({
      title: '교재 사용 중지',
      message: `"${title}" 교재를 사용 중지할까요?\n신규 수납 목록에서는 제외되며, 과거 구매 이력은 그대로 유지됩니다.`,
      confirmText: '사용 중지',
      isDestructive: true,
      onConfirm: () => {
        void (async () => {
          try {
            const ok = await setItemForSale(id, false);
            if (ok) {
              showToast('교재를 사용 중지했습니다.', 'info');
              triggerRefresh();
            }
          } catch (err) {
            showToast.error(err, '교재 사용 중지에 실패했습니다.');
          }
        })();
      },
    });
  };

  const handleReactivateTextbook = (id: string, title: string) => {
    openConfirmDialog({
      title: '교재 다시 사용',
      message: `"${title}" 교재를 다시 판매 목록에 포함할까요?`,
      confirmText: '다시 사용',
      onConfirm: () => {
        void (async () => {
          try {
            const ok = await setItemForSale(id, true);
            if (ok) {
              showToast('교재를 다시 사용하도록 설정했습니다.', 'success');
              triggerRefresh();
            }
          } catch (err) {
            showToast.error(err, '교재 상태 변경에 실패했습니다.');
          }
        })();
      },
    });
  };

  const handleCancelSale = (sale: TextbookSale) => {
    openConfirmDialog({
      title: '교재 지급 취소',
      message: `${sale.studentName} 고객에게 지급된 "${sale.textbookTitle}" ${sale.quantity}권을 취소할까요?\n차감되었던 학원 재고가 다시 복구됩니다.`,
      confirmText: '지급 취소',
      isDestructive: true,
      onConfirm: () => {
        void (async () => {
          try {
            const ok = await cancelSale(sale.id, '교재 지급 취소');
            if (ok) {
              showToast('교재 지급이 취소되고 재고가 복구되었습니다.', 'success');
              triggerRefresh();
            }
          } catch (err) {
            showToast.error(err, '교재 지급 취소에 실패했습니다.');
          }
        })();
      },
    });
  };

  const openReceiptModal = (sale: TextbookSale, payment?: TextbookPayment) => {
    setReceiptSale(sale);
    setReceiptPayment(payment);
    setIsReceiptModalOpen(true);
  };

  const openSaleModal = (textbookId?: string, studentId?: string) => {
    setSaleTextbookId(textbookId);
    setSaleStudentId(studentId);
    setIsSaleModalOpen(true);
  };

  const openPaymentModal = (sale: TextbookSale) => {
    setSelectedSaleForPayment(sale);
    setIsPaymentModalOpen(true);
  };

  const handleLowStockClick = () => {
    setActiveSubTab('inventory');
    setFocusLowStock(true);
  };

  const handleUnpaidClick = () => {
    setActiveSubTab('sales');
  };

  const saleModalDeps = useMemo(
    () => ({
      ...deps,
      getActiveItems: () => textbooks.filter((t) => t.isForSale !== false),
    }),
    [deps, textbooks]
  );

  return (
    <div className={cn(DESKTOP_CONTAINERS.wide, 'space-y-4 pb-6')}>
      <PageHeader
        icon={<BookOpen className="w-6 h-6 text-slate-800" />}
        title="교재 관리"
        description={`교재 입고·재고 현황 파악 및 ${customerWord}별 교재 배부와 수납 내역을 통합 관리합니다`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="md"
              type="button"
              onClick={() => openSaleModal()}
              leftIcon={<ShoppingBag className="w-4 h-4" />}
            >
              {customerWord} 교재 배부
            </Button>
            <Button
              variant="outline"
              size="md"
              type="button"
              onClick={() => {
                setEditingTextbook(null);
                setIsFormModalOpen(true);
              }}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              새 교재 등록
            </Button>
          </div>
        }
      />

      {/* 상단 5대 핵심 지표 요약 카드 */}
      <TextbookSummaryCards
        stats={stats}
        currentYM={currentYM}
        onLowStockClick={handleLowStockClick}
        onUnpaidClick={handleUnpaidClick}
      />

      {/* 정돈된 3대 서브탭 네비게이션 */}
      <TextbookSubTabNav
        activeSubTab={activeSubTab}
        onSubTabChange={setActiveSubTab}
        textbooksCount={textbooks.length}
        salesCount={sales.length}
        transactionsCount={transactions.length}
        unpaidSalesCount={unpaidSalesCount}
      />

      {/* 1. 교재 및 재고 현황 */}
      {activeSubTab === 'inventory' && (
        <TextbookInventoryTab
          textbooks={textbooks}
          focusLowStock={focusLowStock}
          onFocusLowStockHandled={() => setFocusLowStock(false)}
          onDeactivateTextbook={handleDeactivateTextbook}
          onReactivateTextbook={handleReactivateTextbook}
          onOpenStockModal={(tb) => {
            setSelectedTextbookForStock(tb);
            setIsStockModalOpen(true);
          }}
          onEditTextbook={(tb) => {
            setEditingTextbook(tb);
            setIsFormModalOpen(true);
          }}
          onOpenSaleModal={(textbookId) => openSaleModal(textbookId)}
        />
      )}

      {/* 2. 학생 배부 및 수납 관리 (sales & payments 통합 뷰) */}
      {(activeSubTab === 'sales' || activeSubTab === 'payments') && (
        <TextbookSalesTab
          sales={sales}
          onOpenPaymentModal={openPaymentModal}
          onOpenReceiptModal={(sale) => openReceiptModal(sale)}
          onCancelSale={handleCancelSale}
        />
      )}

      {/* 3. 입출고 이력 */}
      {activeSubTab === 'history' && (
        <TextbookHistoryTab transactions={transactions} />
      )}

      {/* 모달 컴포넌트들 */}
      {isFormModalOpen && (
        <TextbookFormModal
          showToast={showToast}
          textbook={editingTextbook}
          onSave={async (data) => {
            try {
              await saveItem(data);
              showToast(
                editingTextbook ? '교재가 수정되었습니다.' : '신규 교재가 등록되었습니다.',
                'success'
              );
              setIsFormModalOpen(false);
              triggerRefresh();
            } catch (err) {
              showToast.error(err, '교재 저장에 실패했습니다.');
            }
          }}
          onClose={() => setIsFormModalOpen(false)}
        />
      )}

      {isSaleModalOpen && (
        <NewSaleModal
          deps={saleModalDeps}
          initialStudentId={saleStudentId}
          initialTextbookId={saleTextbookId}
          onSuccess={(saleId) => {
            setIsSaleModalOpen(false);
            triggerRefresh();
            const created = getSaleById(saleId);
            if (created && created.paidAmount > 0) {
              const payment = getPaymentsBySaleId(saleId)[0];
              openReceiptModal(created, payment);
            }
          }}
          onClose={() => setIsSaleModalOpen(false)}
          onRegisterTextbooks={() => {
            setIsSaleModalOpen(false);
            setActiveSubTab('inventory');
            setEditingTextbook(null);
            setIsFormModalOpen(true);
          }}
        />
      )}

      {isPaymentModalOpen && selectedSaleForPayment && (
        <TextbookPaymentModal
          deps={deps}
          sale={selectedSaleForPayment}
          onSuccess={(paymentId) => {
            setIsPaymentModalOpen(false);
            triggerRefresh();
            const p = getPayments().find((item) => item.id === paymentId);
            if (p && selectedSaleForPayment) {
              openReceiptModal(selectedSaleForPayment, p);
            }
          }}
          onClose={() => setIsPaymentModalOpen(false)}
        />
      )}

      {isStockModalOpen && selectedTextbookForStock && (
        <StockAdjustModal
          deps={deps}
          textbook={selectedTextbookForStock}
          onSuccess={() => {
            setIsStockModalOpen(false);
            syncFromLocalCache();
            triggerRefresh();
          }}
          onClose={() => setIsStockModalOpen(false)}
        />
      )}

      {isReceiptModalOpen && receiptSale && (
        <TextbookReceiptModal
          academySettings={academySettings}
          sale={receiptSale}
          payment={receiptPayment}
          onClose={() => setIsReceiptModalOpen(false)}
        />
      )}
    </div>
  );
};
