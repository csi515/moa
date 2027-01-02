import { useCallback, useEffect, useState, type FC } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  SALE_PAYMENT_METHOD_LABELS,
  saleHistoryService,
  type SaleListItem,
} from '@/capabilities/commerce';
import { EmptyState, Modal } from '@/shared/components';
import {
  AlertBanner,
  Button,
  FORM_CONTROL_CLASS,
  PageListSkeleton,
  StatusBadge,
} from '@/shared/components/ui';
import { useAsyncLock } from '@/shared/hooks';
import { formatLocalDateTimeDisplay, todayIsoLocal } from '@/shared/utils/localDate';
import { formatCurrency } from '@/utils/formatters';
import { skinRetailService } from '../../services/skinRetailService';

interface Props {
  isOpen: boolean;
  organizationId: string;
  onClose: () => void;
  onReturned: () => void;
  onToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const SkinRetailReturnModal: FC<Props> = ({
  isOpen,
  organizationId,
  onClose,
  onReturned,
  onToast,
}) => {
  const [date, setDate] = useState(todayIsoLocal());
  const [sales, setSales] = useState<SaleListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { withLock, isLocked: returning } = useAsyncLock();

  const loadSales = useCallback(async () => {
    if (!isOpen || !organizationId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const list = await saleHistoryService.listSales({
        organizationId,
        date,
      });
      setSales(list);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '판매 내역을 불러오지 못했습니다.');
      setSales([]);
    } finally {
      setLoading(false);
    }
  }, [isOpen, organizationId, date]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  const handleFullReturn = async (sale: SaleListItem) => {
    await withLock(async () => {
      try {
        const detail = await saleHistoryService.getSaleDetail(organizationId, sale.id);
        const returnItems = detail.items
          .map((item) => {
            const returned = detail.returnedQtyByItemId[item.id] ?? 0;
            return {
              saleItemId: item.id,
              quantity: Math.max(0, item.quantity - returned),
            };
          })
          .filter((item) => item.quantity > 0);

        if (returnItems.length === 0) {
          onToast('이미 전량 반품된 거래입니다.', 'info');
          return;
        }

        const method =
          sale.paymentMethod === 'cash' || sale.paymentMethod === 'transfer'
            ? sale.paymentMethod
            : 'card';

        await skinRetailService.createReturn({
          organizationId,
          saleId: sale.id,
          items: returnItems,
          reason: '피부관리샵 상품 반품',
          paymentMethod: method,
        });

        onToast('반품 처리 및 재고 복구가 완료되었습니다.', 'success');
        await loadSales();
        onReturned();
      } catch (err) {
        onToast(err instanceof Error ? err.message : '반품 처리에 실패했습니다.', 'error');
      }
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="판매 내역 · 반품" maxWidth="lg">
      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <label className="text-xs font-bold text-slate-600 flex items-center gap-2">
            <span>조회 일자</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${FORM_CONTROL_CLASS} min-h-[40px] w-auto`}
            />
          </label>
          <span className="text-xs text-slate-500 tabular-nums">총 {sales.length}건</span>
        </div>

        {loadError && (
          <AlertBanner variant="error" title="판매 내역 조회 실패">
            {loadError}
          </AlertBanner>
        )}

        {loading ? (
          <PageListSkeleton rows={3} />
        ) : sales.length === 0 ? (
          <EmptyState
            title="해당 날짜의 판매 내역이 없습니다"
            description="다른 날짜를 선택해 판매 및 반품 내역을 확인하세요."
          />
        ) : (
          <ul className="space-y-2 max-h-[55vh] overflow-y-auto">
            {sales.map((sale) => (
              <li
                key={sale.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-sm text-slate-900 truncate">
                      {sale.productSummaries.join(', ') || '상품 판매'}
                    </p>
                    <StatusBadge
                      status={sale.status === 'completed' ? 'success' : 'neutral'}
                      size="sm"
                    >
                      {sale.status === 'completed'
                        ? '완료'
                        : sale.status === 'refunded'
                          ? '환불'
                          : '취소'}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatLocalDateTimeDisplay(sale.createdAt)} ·{' '}
                    {SALE_PAYMENT_METHOD_LABELS[sale.paymentMethod]}
                    {sale.customerName ? ` · ${sale.customerName}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-sm font-black tabular-nums text-slate-900">
                    {formatCurrency(sale.totalAmount)}
                  </span>
                  {sale.status === 'completed' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={returning}
                      isLoading={returning}
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      onClick={() => void handleFullReturn(sale)}
                    >
                      반품
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
};
