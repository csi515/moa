import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { History, Plus, ShoppingBag } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { EmptyState, PageHeader } from '@/shared/components';
import {
  Button,
  FormField,
  FormModal,
  FORM_CONTROL_CLASS,
  SearchField,
  Select,
} from '@/shared/components/ui';
import { useAsyncLock } from '@/shared/hooks';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import { formatCurrency } from '@/utils/formatters';
import type { PaymentMethod } from '@/capabilities/billing/finance/billingLedgerTypes';
import type { CustomerSearchResult } from '@/core/customer/services/customerLinkService';
import {
  skinRetailService,
  type SkinRetailItem,
} from '../../services/skinRetailService';
import { SkinRetailReturnModal } from './SkinRetailReturnModal';

export function SkinRetailView() {
  const { showToast } = useApp();
  const org = useOrganization();
  const orgId = org.currentOrganization?.id;

  const [catalog, setCatalog] = useState<SkinRetailItem[]>([]);
  const [customers, setCustomers] = useState<CustomerSearchResult[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isProductOpen, setIsProductOpen] = useState(false);
  const [isSaleOpen, setIsSaleOpen] = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [editing, setEditing] = useState<SkinRetailItem | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState(30000);
  const [stock, setStock] = useState(0);
  const [saleProductId, setSaleProductId] = useState('');
  const [saleQty, setSaleQty] = useState(1);
  const [customerId, setCustomerId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const { withLock, isLocked: saving } = useAsyncLock();

  const reload = useCallback(async () => {
    if (!orgId) {
      setCatalog([]);
      setCustomers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [items, customerRows] = await Promise.all([
        skinRetailService.listItems(orgId),
        skinRetailService.listCustomers(orgId, customerSearch),
      ]);
      setCatalog(items);
      setCustomers(customerRows);
    } catch (err) {
      showToast.error(err, '상품 목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [orgId, customerSearch, showToast]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const productDirty =
    isProductOpen &&
    (editing
      ? name !== editing.name || price !== editing.price || stock !== editing.stock
      : name.trim() !== '' || price !== 30000 || stock !== 0);
  const { handleModalConfirmClose: confirmProductClose } = useDirtyFormGuard({
    isDirty: productDirty,
    confirmTitle: editing ? '상품 수정 중단' : '상품 등록 중단',
    confirmMessage: '저장하지 않은 상품 정보가 있습니다. 창을 닫으시겠습니까?',
  });

  const saleDirty = isSaleOpen && (saleQty !== 1 || customerId !== '' || paymentMethod !== 'card');
  const { handleModalConfirmClose: confirmSaleClose } = useDirtyFormGuard({
    isDirty: saleDirty,
    confirmTitle: '판매 등록 중단',
    confirmMessage: '입력한 판매 정보를 버리고 창을 닫으시겠습니까?',
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setPrice(30000);
    setStock(0);
    setIsProductOpen(true);
  };

  const handleCustomerSearch = async (query: string) => {
    setCustomerSearch(query);
    if (!orgId) return;
    try {
      const rows = await skinRetailService.listCustomers(orgId, query);
      setCustomers(rows);
    } catch (err) {
      showToast.error(err, '고객 검색에 실패했습니다.');
    }
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || !orgId || !name.trim()) return;
    await withLock(async () => {
      try {
        await skinRetailService.saveItem(orgId, {
          id: editing?.id,
          name: name.trim(),
          price,
          stock: Math.max(0, stock),
        });
        setIsProductOpen(false);
        await reload();
        showToast(editing ? '상품이 수정되었습니다.' : '상품이 등록되었습니다.', 'success');
      } catch (err) {
        showToast.error(err, '상품 저장에 실패했습니다.');
      }
    });
  };

  const sell = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || !orgId) return;
    await withLock(async () => {
      try {
        const res = await skinRetailService.sell({
          organizationId: orgId,
          productId: saleProductId,
          quantity: saleQty,
          customerId: customerId || null,
          paymentMethod,
        });
        setIsSaleOpen(false);
        await reload();
        showToast('판매가 등록되었습니다.', 'success');
        if (res.incomeWarning) {
          showToast(res.incomeWarning, 'warning');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : '판매 등록에 실패했습니다.', 'warning');
      }
    });
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4 pb-4">
      <PageHeader
        icon={<ShoppingBag className="w-5 h-5" />}
        iconClassName="text-rose-600"
        title="상품"
        description="화장품 등 판매 상품과 재고·판매·반품을 관리합니다"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="default"
              leftIcon={<History className="w-4 h-4" />}
              disabled={!orgId}
              onClick={() => setIsReturnOpen(true)}
            >
              판매/반품
            </Button>
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => {
                setSaleProductId(catalog[0]?.id || '');
                setSaleQty(1);
                setCustomerId('');
                setPaymentMethod('card');
                setIsSaleOpen(true);
              }}
              disabled={loading || catalog.length === 0}
            >
              판매
            </Button>
            <Button
              type="button"
              variant="primary"
              size="default"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openCreate}
              disabled={!orgId || loading}
            >
              상품
            </Button>
          </div>
        }
      />

      {loading ? (
        <PageListSkeleton rows={3} />
      ) : catalog.length === 0 ? (
        <EmptyState
          title="등록된 상품이 없습니다"
          description="판매할 상품을 먼저 등록해 주세요"
          action={
            orgId
              ? {
                  label: '상품 등록',
                  onClick: openCreate,
                  icon: <Plus className="w-4 h-4" />,
                }
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {catalog.map((item) => (
            <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="font-bold text-slate-900">{item.name}</p>
              <p className="text-sm text-slate-500 mt-1 tabular-nums">
                {formatCurrency(item.price)} · 재고 {item.stock}
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-2 text-rose-600 hover:bg-rose-50 px-2"
                onClick={() => {
                  setEditing(item);
                  setName(item.name);
                  setPrice(item.price);
                  setStock(item.stock);
                  setIsProductOpen(true);
                }}
              >
                수정
              </Button>
            </div>
          ))}
        </div>
      )}

      <FormModal
        isOpen={isProductOpen}
        onClose={() => setIsProductOpen(false)}
        title={editing ? '상품 수정' : '상품 등록'}
        onSubmit={saveProduct}
        submitLabel="저장"
        isSubmitting={saving}
        submitDisabled={!name.trim()}
        dirty={productDirty}
        confirmClose={confirmProductClose}
      >
        <FormField label="상품명" required>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${FORM_CONTROL_CLASS} min-h-[44px]`}
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="판매가">
            <input
              type="number"
              min={0}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value) || 0)}
              className={`${FORM_CONTROL_CLASS} min-h-[44px] tabular-nums`}
            />
          </FormField>
          <FormField label="재고">
            <input
              type="number"
              min={0}
              value={stock}
              onChange={(e) => setStock(Number(e.target.value) || 0)}
              className={`${FORM_CONTROL_CLASS} min-h-[44px] tabular-nums`}
            />
          </FormField>
        </div>
      </FormModal>

      <FormModal
        isOpen={isSaleOpen}
        onClose={() => setIsSaleOpen(false)}
        title="상품 판매"
        onSubmit={sell}
        submitLabel="판매 등록"
        isSubmitting={saving}
        submitDisabled={!saleProductId}
        dirty={saleDirty}
        confirmClose={confirmSaleClose}
      >
        <FormField label="상품" required>
          <Select
            required
            value={saleProductId}
            onChange={(e) => setSaleProductId(e.target.value)}
            aria-label="상품"
            placeholder="선택"
          >
            {catalog.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · 재고 {item.stock}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="수량" required>
          <input
            type="number"
            min={1}
            value={saleQty}
            onChange={(e) => setSaleQty(Math.max(1, Number(e.target.value) || 1))}
            className={`${FORM_CONTROL_CLASS} min-h-[44px] tabular-nums`}
          />
        </FormField>

        <div className="space-y-2">
          <SearchField
            value={customerSearch}
            onChange={(q) => void handleCustomerSearch(q)}
            placeholder="고객 이름·연락처 검색"
          />
          <FormField label="고객">
            <Select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              aria-label="고객"
            >
              <option value="">선택 안 함</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.phone ? ` · ${c.phone}` : ''}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField label="결제">
          <Select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            aria-label="결제"
          >
            <option value="card">카드</option>
            <option value="cash">현금</option>
            <option value="transfer">계좌이체</option>
          </Select>
        </FormField>
      </FormModal>

      {orgId && (
        <SkinRetailReturnModal
          isOpen={isReturnOpen}
          organizationId={orgId}
          onClose={() => setIsReturnOpen(false)}
          onReturned={() => void reload()}
          onToast={(msg, type) => showToast(msg, type)}
        />
      )}
    </div>
  );
}
