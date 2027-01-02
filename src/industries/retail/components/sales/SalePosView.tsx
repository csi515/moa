import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { useCallback, useEffect, useMemo, useState, type FC } from 'react';
import { cn } from '@/shared/lib/utils';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import {
  ShoppingCart,
  Sparkles,
  PlayCircle,
  Trash2,
  Clock,
  Check,
  Flame,
  Calculator,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { isSupabaseConfigured } from '@/lib/supabase';
import { EmptyState, PageHeader, Modal } from '@/shared/components';
import { Button, FORM_ACTION_BUTTON_CLASS, SearchField } from '@/shared/components/ui';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import { formatCurrency } from '@/utils/formatters';
import {
  applyTaxToAmount,
  defaultTaxPolicy,
  resolveRoundingPolicy,
  resolveTaxPolicy,
  type RoundingPolicy,
  type TaxPolicy,
} from '@/core/policies/taxPolicyService';
import {
  useBarcodeScanner,
  playScannerSound,
} from '@/capabilities/inventory';
import {
  resolveCurrentPrice,
  type PromotionalDeal,
  PromotionListPage,
  promotionalDealService,
} from '@/capabilities/promotional_deal';
import { PosReconciliationListPage } from '@/capabilities/daily_pos_reconciliation';
import { saleService } from '../../services/saleService';
import {
  cartTotalAmount,
  type SaleCartLine,
  type SaleCatalogItem,
} from '../../types/sale';
import { SALE_POS_COPY as COPY } from './salePosCopy';
import { SaleCheckoutModal } from './SaleCheckoutModal';
import { SaleQuickReturnModal } from './SaleQuickReturnModal';
import { SaleReceiptPrintModal, type ReceiptData } from './SaleReceiptPrintModal';
import { matchCatalogItem } from './saleCatalogMatch';
import { SalePosQuickTouchBar } from './SalePosQuickTouchBar';
import { SalePosDesktopCart, SalePosMobileCartBar } from './SalePosCartPanels';

interface HeldCart {
  id: string;
  createdAt: string;
  lines: SaleCartLine[];
  totalAmount: number;
}

export const SalePosView: FC = () => {
  const { showToast, openConfirmDialog } = useApp();
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;

  const [catalog, setCatalog] = useState<SaleCatalogItem[]>([]);
  const [promotionalDeals, setPromotionalDeals] = useState<PromotionalDeal[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<SaleCartLine[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<ReceiptData | null>(null);
  const [lastAddedKey, setLastAddedKey] = useState<string | null>(null);
  const [taxPolicy, setTaxPolicy] = useState<TaxPolicy>(() =>
    defaultTaxPolicy(orgId || 'local-org')
  );
  const [roundingPolicy, setRoundingPolicy] = useState<RoundingPolicy | null>(null);

  // [개선안 3] 주문 보류(Hold / Park) 및 복원 상태
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [heldModalOpen, setHeldModalOpen] = useState(false);

  // [개선안 4] 장바구니 전체 할인 모달
  const [totalDiscountModalOpen, setTotalDiscountModalOpen] = useState(false);
  const [totalDiscountType, setTotalDiscountType] = useState<'won' | 'percent'>('won');
  const [totalDiscountInput, setTotalDiscountInput] = useState('');

  // [승격 Capability 연동] 특가 프로모션 관리 & POS 일일 시재 마감 모달
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [reconciliationModalOpen, setReconciliationModalOpen] = useState(false);

  // [개선안 2] 스마트 영수증 반품 모달 상태
  const [quickReturnOpen, setQuickReturnOpen] = useState(false);

  // [빠른 터치 매대] 펼치기/접기 상태
  const [quickTouchExpanded, setQuickTouchExpanded] = useState(false);

  // [상용 UX] 장바구니에 상품이 있을 때 브라우저 이탈 방지
  useDirtyFormGuard({
    isDirty: cart.length > 0,
    message: '계산 중인 장바구니 상품이 있습니다. 페이지를 벗어나시겠습니까?',
  });

  const load = useCallback(async () => {
    if (!orgId || !isSupabaseConfigured()) {
      setCatalog([]);
      setPromotionalDeals([]);
      return;
    }
    setLoading(true);
    try {
      const [catalogItems, deals] = await Promise.all([
        saleService.listCatalog(orgId),
        promotionalDealService.listActiveDeals(orgId),
      ]);

      setCatalog(catalogItems);
      setPromotionalDeals(deals);
    } catch (err) {
      showToast.error(err, COPY.loadError);
      setCatalog([]);
    } finally {
      setLoading(false);
    }
  }, [orgId, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!orgId || !isSupabaseConfigured()) {
      setTaxPolicy(defaultTaxPolicy(orgId || 'local-org'));
      setRoundingPolicy(null);
      return;
    }
    let cancelled = false;
    void Promise.all([resolveTaxPolicy(orgId), resolveRoundingPolicy(orgId)]).then(
      ([tax, rounding]) => {
        if (cancelled) return;
        setTaxPolicy(tax);
        setRoundingPolicy(rounding);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [orgId]);

  // 상품 ID별 활성 프로모션 매핑
  const promoMapByProductId = useMemo(() => {
    const map = new Map<string, PromotionalDeal>();
    for (const d of promotionalDeals) {
      if (d.target_type === 'RETAIL' && d.target_id) {
        map.set(d.target_id, d);
      }
    }
    return map;
  }, [promotionalDeals]);

  // 바코드가 없는 제품 목록 (상단 빠른 터치 매대용)
  const noBarcodeItems = useMemo(() => {
    return catalog.filter((item) => !item.productCode || item.productCode.trim() === '');
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (row) =>
        row.productName.toLowerCase().includes(q) ||
        (row.variantName?.toLowerCase().includes(q) ?? false) ||
        (row.productCode?.toLowerCase().includes(q) ?? false)
    );
  }, [catalog, search]);

  const total = useMemo(() => cartTotalAmount(cart), [cart]);
  const taxed = useMemo(
    () => applyTaxToAmount(total, taxPolicy, roundingPolicy ?? undefined),
    [total, taxPolicy, roundingPolicy]
  );

  // [promotional_deal 승격 엔진 연동] 상품 담을 때 특가 자동 판정
  const addToCart = useCallback(
    (item: SaleCatalogItem) => {
      setLastAddedKey(item.key);
      setTimeout(() => setLastAddedKey(null), 1500);

      const deal = promoMapByProductId.get(item.productId);
      const priceResolution = resolveCurrentPrice(item.unitPrice, deal);
      const isPromoActive = priceResolution.isDiscounted && priceResolution.status === 'ACTIVE';
      const unitPrice = item.unitPrice;
      const discountAmount = isPromoActive ? Math.max(0, unitPrice - priceResolution.currentPrice) : 0;

      setCart((prev) => {
        const existing = prev.find((line) => line.key === item.key);
        if (existing) {
          const nextQty = existing.quantity + 1;
          const lineDiscount = isPromoActive ? discountAmount * nextQty : (existing.discountAmount ?? 0);
          return prev.map((line) =>
            line.key === item.key
              ? { ...line, quantity: nextQty, discountAmount: lineDiscount }
              : line
          );
        }
        return [
          ...prev,
          {
            key: item.key,
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantName: item.variantName,
            unitPrice: item.unitPrice,
            quantity: 1,
            discountAmount: discountAmount > 0 ? discountAmount : undefined,
          },
        ];
      });
    },
    [promoMapByProductId]
  );

  const setQty = (key: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((line) => line.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((line) => (line.key === key ? { ...line, quantity } : line))
    );
  };

  const handleApplyLineDiscount = (key: string, discountAmount: number) => {
    setCart((prev) =>
      prev.map((line) => (line.key === key ? { ...line, discountAmount } : line))
    );
  };

  // 장바구니 전체 할인 일괄 배분
  const handleApplyTotalDiscount = () => {
    const rawVal = Number(totalDiscountInput.replace(/[^\d]/g, '')) || 0;
    if (rawVal <= 0 || cart.length === 0) {
      setTotalDiscountModalOpen(false);
      return;
    }

    const currentBaseTotal = cart.reduce(
      (sum, line) => sum + Math.max(0, line.unitPrice) * Math.max(0, line.quantity),
      0
    );
    if (currentBaseTotal <= 0) return;

    let targetDiscountTotal = 0;
    if (totalDiscountType === 'percent') {
      const pct = Math.min(100, Math.max(0, rawVal));
      targetDiscountTotal = Math.round((currentBaseTotal * pct) / 100);
    } else {
      targetDiscountTotal = Math.min(currentBaseTotal, Math.max(0, rawVal));
    }

    let remainingDiscount = targetDiscountTotal;
    setCart((prev) =>
      prev.map((line, idx) => {
        const lineBase = Math.max(0, line.unitPrice) * Math.max(0, line.quantity);
        if (idx === prev.length - 1) {
          const discountAmount = remainingDiscount;
          return { ...line, discountAmount };
        }
        const ratio = lineBase / currentBaseTotal;
        const lineDiscount = Math.min(lineBase, Math.round(targetDiscountTotal * ratio));
        remainingDiscount -= lineDiscount;
        return { ...line, discountAmount: lineDiscount };
      })
    );

    showToast(`전체 할인 ${formatCurrency(targetDiscountTotal)}이 적용되었습니다.`, 'success');
    setTotalDiscountModalOpen(false);
    setTotalDiscountInput('');
  };

  // [개선안 3] 주문 보류(Park / Hold)
  const handleHoldCart = () => {
    if (cart.length === 0) return;
    const newHold: HeldCart = {
      id: `hold_${Date.now()}`,
      createdAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
      lines: [...cart],
      totalAmount: total,
    };
    setHeldCarts((prev) => [newHold, ...prev]);
    setCart([]);
    showToast(`현재 주문이 보류되었습니다 (보류 목록: ${heldCarts.length + 1}건)`, 'info');
  };

  // [개선안 3] 보류된 주문 복원
  const handleRestoreHeldCart = (held: HeldCart) => {
    if (cart.length > 0) {
      openConfirmDialog({
        title: '장바구니 교체 확인',
        message: '현재 장바구니에 상품이 있습니다. 현재 상품을 비우고 보류된 주문을 불러오시겠습니까?',
        confirmText: '불러오기',
        cancelText: '취소',
        onConfirm: () => {
          setCart(held.lines);
          setHeldCarts((prev) => prev.filter((h) => h.id !== held.id));
          setHeldModalOpen(false);
          showToast('보류된 주문을 복원했습니다.', 'success');
        },
      });
    } else {
      setCart(held.lines);
      setHeldCarts((prev) => prev.filter((h) => h.id !== held.id));
      setHeldModalOpen(false);
      showToast('보류된 주문을 복원했습니다.', 'success');
    }
  };

  const handleDeleteHeldCart = (id: string) => {
    setHeldCarts((prev) => prev.filter((h) => h.id !== id));
  };

  // [기성품 바코드] USB/블루투스 HID 바코드/QR 스캐너 입력 감지
  const handleBarcodeScanned = useCallback(
    (code: string) => {
      const cleanCode = code.trim();
      const matched = matchCatalogItem(cleanCode, catalog);
      if (matched) {
        addToCart(matched);
        showToast(`'${matched.productName}' 상품이 추가되었습니다 (+1)`, 'success');
      } else {
        showToast('등록된 상품이 없습니다.', 'warning');
      }
    },
    [catalog, addToCart, showToast]
  );

  useBarcodeScanner({
    onScan: handleBarcodeScanned,
    enabled:
      Boolean(orgId) &&
      !checkoutOpen &&
      !totalDiscountModalOpen &&
      !heldModalOpen &&
      !promoModalOpen &&
      !reconciliationModalOpen,
    feedbackOnScan: false,
  });

  // [개선안 2] 데스크톱 키보드 단축키 시스템 (F1, F2, Space, Delete)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        checkoutOpen ||
        totalDiscountModalOpen ||
        heldModalOpen ||
        promoModalOpen ||
        reconciliationModalOpen
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (cart.length > 0) setCheckoutOpen(true);
      } else if (e.key === 'F1') {
        e.preventDefault();
        if (cart.length > 0) setCheckoutOpen(true);
      } else if (e.key === 'F2') {
        e.preventDefault();
        if (cart.length > 0) setCheckoutOpen(true);
      } else if (e.key === 'Delete') {
        e.preventDefault();
        if (cart.length > 0) {
          openConfirmDialog({
            title: '장바구니 비우기',
            message: '장바구니의 모든 상품을 비우시겠습니까?',
            confirmText: '비우기',
            cancelText: '취소',
            isDestructive: true,
            onConfirm: () => setCart([]),
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    cart,
    checkoutOpen,
    totalDiscountModalOpen,
    heldModalOpen,
    promoModalOpen,
    reconciliationModalOpen,
    openConfirmDialog,
  ]);

  if (!orgId) {
    return (
      <div className="p-4 sm:p-6">
        <EmptyState
          icon={<ShoppingCart className="w-10 h-10" />}
          title={COPY.noOrg}
          description="조직 선택 후 판매할 수 있습니다"
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-6">
      <div className={cn(DESKTOP_CONTAINERS.wide, 'flex min-h-0 flex-1 flex-col gap-2')}>
        <PageHeader
          icon={<ShoppingCart className="w-5 h-5" />}
          iconClassName="text-teal-600"
          title={COPY.title}
          description={COPY.description}
          actions={
            <div className="flex flex-wrap items-center justify-end gap-2">
              {heldCarts.length > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="default"
                  onClick={() => setHeldModalOpen(true)}
                  leftIcon={<Clock className="w-4 h-4" />}
                >
                  보류 주문 ({heldCarts.length})
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setQuickReturnOpen(true)}
                title="단말기 영수증 금액/고객명으로 즉시 반품"
                leftIcon={<RotateCcw className="w-4 h-4" />}
              >
                영수증 반품
              </Button>
              <div className="flex flex-wrap items-center gap-1.5 sm:pl-2 sm:border-l sm:border-slate-200">
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => setPromoModalOpen(true)}
                  title="기간 한정 특가 및 프로모션 관리"
                  leftIcon={<Flame className="w-3.5 h-3.5" />}
                >
                  프로모션
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => setReconciliationModalOpen(true)}
                  title="일일 현금 시재 정산 및 POS 마감"
                  leftIcon={<Calculator className="w-3.5 h-3.5" />}
                >
                  시재 마감
                </Button>
              </div>
            </div>
          }
        />

        {/* 바코드 스캐너 대기 및 검색 툴바 */}
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={COPY.searchPlaceholder}
          className="w-full"
        />

        <SalePosQuickTouchBar
          items={noBarcodeItems}
          expanded={quickTouchExpanded}
          onToggleExpanded={() => setQuickTouchExpanded((prev) => !prev)}
          onAddToCart={addToCart}
        />

        <div className="min-h-0 flex-1 flex flex-col lg:grid lg:grid-cols-12 lg:gap-4 lg:items-start">
          <div className="min-h-0 flex-1 lg:col-span-7">
        {loading ? (
          <PageListSkeleton rows={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart className="w-10 h-10" />}
            title={catalog.length === 0 ? COPY.emptyCatalog : COPY.emptySearch}
            description={catalog.length === 0 ? COPY.emptyCatalogHint : undefined}
          />
        ) : (
          <ul className="space-y-2">
            {filtered.map((item) => {
              const isJustAdded = lastAddedKey === item.key;
              const deal = promoMapByProductId.get(item.productId);
              const priceRes = resolveCurrentPrice(item.unitPrice, deal);
              const hasDeal = priceRes.isDiscounted && priceRes.status === 'ACTIVE';

              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => addToCart(item)}
                    className={`w-full text-left bg-white rounded-2xl border p-4 min-h-[72px] transition-all cursor-pointer ${
                      isJustAdded
                        ? 'border-teal-500 bg-teal-50/50 shadow-sm ring-1 ring-teal-400'
                        : 'border-slate-200 active:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-slate-900 truncate">{item.productName}</p>
                          {hasDeal && (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                              <Flame className="w-3 h-3 text-rose-500" /> {priceRes.discountRate}% 특가
                            </span>
                          )}
                          {isJustAdded && (
                            <span className="text-[10px] font-bold text-teal-600 flex items-center gap-0.5">
                              <Sparkles className="w-3 h-3" /> 담김!
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.variantName ?? COPY.singleOption}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        {hasDeal ? (
                          <>
                            <p className="text-xs text-slate-400 line-through tabular-nums">
                              {formatCurrency(item.unitPrice)}
                            </p>
                            <p className="font-bold tabular-nums text-rose-600 text-base">
                              {formatCurrency(priceRes.currentPrice)}
                            </p>
                          </>
                        ) : (
                          <p className="font-bold tabular-nums text-teal-700">
                            {formatCurrency(item.unitPrice)}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        </div>

        <SalePosDesktopCart
          cart={cart}
          total={total}
          taxRate={taxPolicy.rate}
          taxMode={taxPolicy.mode}
          taxGross={taxed.gross}
          taxAmount={taxed.tax}
          checkoutOpen={checkoutOpen}
          onSetQty={setQty}
          onApplyLineDiscount={handleApplyLineDiscount}
          onOpenTotalDiscount={() => setTotalDiscountModalOpen(true)}
          onHoldCart={handleHoldCart}
          onClearCart={() => setCart([])}
          onCheckout={() => setCheckoutOpen(true)}
        />
        </div>
      </div>

      <SalePosMobileCartBar
        cart={cart}
        total={total}
        taxRate={taxPolicy.rate}
        taxMode={taxPolicy.mode}
        taxGross={taxed.gross}
        taxAmount={taxed.tax}
        checkoutOpen={checkoutOpen}
        onSetQty={setQty}
        onApplyLineDiscount={handleApplyLineDiscount}
        onOpenTotalDiscount={() => setTotalDiscountModalOpen(true)}
        onHoldCart={handleHoldCart}
        onClearCart={() => setCart([])}
        onCheckout={() => setCheckoutOpen(true)}
      />

      {/* 결제 모달 */}
      <SaleCheckoutModal
        isOpen={checkoutOpen}
        organizationId={orgId}
        lines={cart}
        onClose={() => setCheckoutOpen(false)}
        onCompleted={(amount, sale, changeInfo, splitDetail) => {
          let msg = COPY.saleDone(formatCurrency(amount));
          if (splitDetail) {
            msg += ` [복합결제: 현금 ${formatCurrency(splitDetail.cashAmount)} + 카드 ${formatCurrency(splitDetail.cardAmount)}]`;
          }
          if (changeInfo && changeInfo.change > 0) {
            msg += ` (거스름돈: ${formatCurrency(changeInfo.change)})`;
          }
          showToast(msg, 'success');
          if (sale?.pointEarnWarning) {
            showToast(sale.pointEarnWarning, 'warning');
          }
          if (sale) {
            setCompletedReceipt({
              id: sale.id,
              createdAt: sale.createdAt,
              totalAmount: sale.totalAmount,
              pointsUsed: sale.pointsUsed,
              paymentMethod: sale.paymentMethod,
              splitDetail,
              items: sale.items.map((i) => ({
                productNameSnapshot: i.productNameSnapshot,
                quantity: i.quantity,
                unitPrice: i.unitPrice,
                discountAmount: i.discountAmount,
                lineAmount: i.lineAmount,
              })),
            });
          }
          setCart([]);
          setCheckoutOpen(false);
        }}
        onError={(message) => showToast(message, 'error')}
      />

      {/* 결제 완료 시 영수증 즉시 출력 모달 */}
      <SaleReceiptPrintModal
        isOpen={Boolean(completedReceipt)}
        onClose={() => setCompletedReceipt(null)}
        receipt={completedReceipt}
      />

      {/* [개선안 2] 스마트 영수증 반품 모달 */}
      <SaleQuickReturnModal
        isOpen={quickReturnOpen}
        organizationId={orgId}
        onClose={() => setQuickReturnOpen(false)}
        onReturnCompleted={(refundAmount) => {
          showToast(`반품 환불(${formatCurrency(refundAmount)})이 정상 완료되었습니다. 재고가 복구되었습니다.`, 'success');
          void load();
        }}
        onError={(msg) => showToast(msg, 'error')}
      />

      {/* [개선안 3] 주문 보류 목록 모달 */}
      <Modal
        isOpen={heldModalOpen}
        onClose={() => setHeldModalOpen(false)}
        title="보류된 주문 목록"
        maxWidth="md"
      >
        <div className="p-4 sm:p-6 space-y-3">
          {heldCarts.length === 0 ? (
            <p className="text-center text-slate-500 py-6 text-sm">보류된 주문이 없습니다.</p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[60vh] overflow-y-auto">
              {heldCarts.map((held) => (
                <li key={held.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {held.createdAt}
                      </span>
                      <span className="font-bold text-slate-900 text-sm">
                        {held.lines[0]?.productName}
                        {held.lines.length > 1 && ` 외 ${held.lines.length - 1}건`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      총 {held.lines.reduce((s, l) => s + l.quantity, 0)}개 · {formatCurrency(held.totalAmount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRestoreHeldCart(held)}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 flex items-center gap-1 cursor-pointer"
                    >
                      <PlayCircle className="w-3.5 h-3.5" /> 불러오기
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHeldCart(held.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="보류 삭제"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>

      {/* [개선안 4] 장바구니 전체 할인 모달 */}
      <Modal
        isOpen={totalDiscountModalOpen}
        onClose={() => setTotalDiscountModalOpen(false)}
        title="장바구니 전체 할인 적용"
        maxWidth="sm"
      >
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setTotalDiscountType('won')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                totalDiscountType === 'won' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
              }`}
            >
              금액 할인 (원)
            </button>
            <button
              type="button"
              onClick={() => setTotalDiscountType('percent')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                totalDiscountType === 'percent' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
              }`}
            >
              할인율 (%)
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {totalDiscountType === 'won' ? '할인 금액 입력' : '할인율 입력 (%)'}
            </label>
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={totalDiscountInput}
                onChange={(e) => setTotalDiscountInput(e.target.value.replace(/[^\d]/g, ''))}
                placeholder={totalDiscountType === 'won' ? '예: 3000' : '예: 10'}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 pr-10 text-base font-bold tabular-nums text-slate-900 focus:outline-teal-600"
                autoFocus
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                {totalDiscountType === 'won' ? '원' : '%'}
              </span>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTotalDiscountModalOpen(false)}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleApplyTotalDiscount}
              className="flex-1 min-h-[44px] rounded-xl bg-teal-600 text-white text-sm font-bold hover:bg-teal-700 cursor-pointer flex items-center justify-center gap-1"
            >
              <Check className="w-4 h-4" /> 적용하기
            </button>
          </div>
        </div>
      </Modal>

      {/* [승격 Capability] promotional_deal (특가 프로모션 모달) */}
      <Modal
        isOpen={promoModalOpen}
        onClose={() => {
          setPromoModalOpen(false);
          void load();
        }}
        title="기간 한정 특가 & 이벤트 프로모션"
        maxWidth="4xl"
      >
        <div className="p-4 sm:p-6 max-h-[80vh] overflow-y-auto">
          <PromotionListPage />
        </div>
      </Modal>

      {/* [승격 Capability] daily_pos_reconciliation (일일 POS 마감 정산 모달) */}
      <Modal
        isOpen={reconciliationModalOpen}
        onClose={() => setReconciliationModalOpen(false)}
        title="일일 POS 마감 및 현금 시재 정산"
        maxWidth="4xl"
      >
        <div className="p-4 sm:p-6 max-h-[80vh] overflow-y-auto">
          <PosReconciliationListPage />
        </div>
      </Modal>
    </div>
  );
};
