import React, { useEffect, useState, useMemo } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { createTenantQueryKey } from '@/core/query/tenantQueryKeys';
import {
  Receipt,
  FileSpreadsheet,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Share2,
  Plus,
  Search,
  Filter,
  DollarSign,
  AlertOctagon,
  Building,
  User,
  Phone,
  Mail,
  ShieldAlert,
  ChevronRight,
  Download,
} from 'lucide-react';
import { showToast } from '@/shared/feedback/uiFeedback';
import { LocalStorageNoticeBanner, StandardDataTable } from '@/shared/components';
import { ListLoadingSkeleton, EmptyState, Button, Input } from '@/shared/components/ui';
import { commitOptimistic } from '@/core/feedback/optimisticStatus';
import { celebrateSuccess, pulseError } from '@/core/feedback/sensoryFeedback';
import { getTenantStorageKey } from '@/shared/utils/tenantStorage';
import { todayIsoLocal, yearMonthLocal, shiftDateIso } from '@/shared/utils/localDate';
import {
  transitionInvoiceStatus,
  filterMonthlyFees,
  summarizeOpenFees,
  type CounterFeeFilter,
  generateInvoiceShareText,
  generateHometaxTaxInvoiceCsv,
  calculateAccountsReceivableAging,
  type InvoiceRecord,
  type InvoiceStatus,
  type TaxInvoice,
  type UnpaidRecord,
} from '../domain/billingInvoicingEngine';
import { BillingInvoicingAgingTab } from './BillingInvoicingAgingTab';
import { BillingInvoicingNewModal } from './BillingInvoicingNewModal';

const STORAGE_KEY_INVOICES = 'moa_billing_invoices';

export interface BillingInvoicingViewProps {
  title?: string;
  subtitle?: string;
  orgName?: string;
}

const DEFAULT_INVOICES: InvoiceRecord[] = [
  {
    id: 'inv-001',
    memberId: 'cust-101',
    memberName: '(주)알파인더스트리',
    amount: 3500000,
    billingYearMonth: '2026-10',
    dueDate: '2026-10-15',
    status: 'PAID',
    paidAt: '2026-10-14T09:30:00Z',
  },
  {
    id: 'inv-002',
    memberId: 'cust-102',
    memberName: '베타솔루션즈',
    amount: 1800000,
    billingYearMonth: '2026-10',
    dueDate: '2026-10-20',
    status: 'PENDING',
  },
  {
    id: 'inv-003',
    memberId: 'cust-103',
    memberName: '감마제조(주)',
    amount: 4200000,
    billingYearMonth: '2026-09',
    dueDate: '2026-09-25',
    status: 'OVERDUE',
  },
  {
    id: 'inv-004',
    memberId: 'cust-104',
    memberName: '델타물류',
    amount: 5500000,
    billingYearMonth: '2026-08',
    dueDate: '2026-08-15',
    status: 'OVERDUE',
  },
  {
    id: 'inv-005',
    memberId: 'cust-105',
    memberName: '에코에너지(주)',
    amount: 9800000,
    billingYearMonth: '2026-06',
    dueDate: '2026-06-30',
    status: 'OVERDUE',
  },
];

function MonthlyFeeQuickBar({
  invoices,
  filter,
  onFilter,
  onPayFirstOpen,
}: {
  invoices: InvoiceRecord[];
  filter: CounterFeeFilter;
  onFilter: (next: CounterFeeFilter) => void;
  onPayFirstOpen: () => void;
}) {
  const summary = summarizeOpenFees(invoices);
  const tabs: { id: CounterFeeFilter; label: string }[] = [
    { id: 'all', label: '전체' },
    { id: 'open', label: `미납/연체만 보기 (${summary.people}명)` },
    { id: 'paid', label: '완납' },
  ];
  return (
    <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-bold text-amber-900">
        미납 {summary.people}명 · 미수금 {summary.amount.toLocaleString('ko-KR')}원
      </p>
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            variant={filter === tab.id ? 'primary' : 'outline'}
            size="lg"
            className="rounded-xl px-3 text-sm font-bold"
            onClick={() => onFilter(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
        <Button
          type="button"
          variant="success"
          size="lg"
          className="rounded-xl px-3 text-sm font-bold"
          onClick={onPayFirstOpen}
        >
          수납 완료 처리
        </Button>
      </div>
    </section>
  );
}

function readLocalInvoicesFallback(storageKey: string): InvoiceRecord[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) return JSON.parse(raw);
  } catch {
    // 무시
  }
  return DEFAULT_INVOICES;
}

export const BillingInvoicingView: React.FC<BillingInvoicingViewProps> = ({
  title = '정기 청구 & 미수금 에이징 원장',
  subtitle = '홈택스 세금계산서 일괄발행 및 거래처 미수금 연체 리스크 관제',
  orgName = '모아 엔터프라이즈',
}) => {
  const [activeTab, setActiveTab] = useState<'invoices' | 'aging'>('invoices');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [feeFilter, setFeeFilter] = useState<CounterFeeFilter>('all');
  const [isNewInvoiceModalOpen, setIsNewInvoiceModalOpen] = useState(false);

  const { currentOrganization } = useOrganization();
  const organizationId = currentOrganization?.id ?? null;
  const storageKey = getTenantStorageKey(STORAGE_KEY_INVOICES);

  // 1. Refine v5 데이터 페칭 우선
  const { query } = useList<any>({
    resource: 'billing_invoices',
    pagination: { mode: 'off' },
    queryOptions: {
      enabled: Boolean(organizationId),
      queryKey: createTenantQueryKey(organizationId, 'billing_invoices'),
    },
  });

  const refineRows = query?.data?.data as InvoiceRecord[] | undefined;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: mutateCreate } = useCreate();
  const { mutate: mutateUpdate } = useUpdate();

  // 2. 로컬스토리지 폴백 상태 (사업장/storageKey 전환 시 즉시 초기화)
  const [statusOverlay, setStatusOverlay] = useState<Record<string, InvoiceRecord>>({});
  const [localInvoices, setLocalInvoices] = useState<InvoiceRecord[]>(() =>
    readLocalInvoicesFallback(storageKey)
  );

  useEffect(() => {
    setStatusOverlay({});
    setLocalInvoices(readLocalInvoicesFallback(storageKey));
  }, [storageKey, organizationId]);

  const invoices = useMemo(() => {
    const base = refineRows && refineRows.length > 0 ? refineRows : localInvoices;
    return base.map((invoice) => statusOverlay[invoice.id] ?? invoice);
  }, [refineRows, localInvoices, statusOverlay]);

  const saveLocalInvoices = (next: InvoiceRecord[]) => {
    setLocalInvoices(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // 무시
    }
  };

  // 미수금(미납) 목록 추출
  const unpaidRecords: UnpaidRecord[] = useMemo(() => {
    return invoices
      .filter((inv) => inv.status === 'PENDING' || inv.status === 'OVERDUE')
      .map((inv) => ({
        id: inv.id,
        memberOrCompanyId: inv.memberId,
        memberOrCompanyName: inv.memberName,
        dueDate: inv.dueDate,
        amount: inv.amount,
        invoiceNumber: `INV-${inv.billingYearMonth.replace('-', '')}-${inv.id.slice(-3)}`,
      }));
  }, [invoices]);

  // 미수금 에이징 분석 계산
  const agingSummary = useMemo(() => {
    return calculateAccountsReceivableAging(unpaidRecords);
  }, [unpaidRecords]);

  // 필터링된 청구서 목록
  const filteredInvoices = useMemo(() => {
    let result = filterMonthlyFees(invoices, feeFilter);
    if (statusFilter !== 'ALL') {
      result = result.filter((inv) => inv.status === statusFilter);
    }
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (inv) =>
          inv.memberName.toLowerCase().includes(term) ||
          inv.billingYearMonth.includes(term) ||
          inv.id.toLowerCase().includes(term)
      );
    }
    return result;
  }, [invoices, statusFilter, searchTerm, feeFilter]);

  // 수납 처리 (PAY)
  const handlePay = (invoice: InvoiceRecord) => {
    const res = transitionInvoiceStatus(invoice, 'PAY');
    if (!res.success) {
      pulseError();
      showToast(res.error || '수납 처리에 실패했습니다.', 'warning');
      return;
    }
    const next = invoices.map((inv) => (inv.id === invoice.id ? res.updatedInvoice : inv));
    void commitOptimistic({
      apply: () => {
        setStatusOverlay((current) => ({ ...current, [invoice.id]: res.updatedInvoice }));
        if (!refineRows || refineRows.length === 0) saveLocalInvoices(next);
      },
      rollback: () => {
        setStatusOverlay((current) => {
          const copy = { ...current };
          delete copy[invoice.id];
          return copy;
        });
        if (!refineRows || refineRows.length === 0) saveLocalInvoices(invoices);
      },
      persist: () =>
        new Promise<void>((resolve, reject) => {
          if (!refineRows || refineRows.length === 0) {
            resolve();
            return;
          }
          mutateUpdate(
            {
              resource: 'billing_invoices',
              id: invoice.id,
              values: { status: 'PAID', paid_at: res.updatedInvoice.paidAt },
            },
            {
              onSuccess: () => {
                refetch();
                resolve();
              },
              onError: () => reject(new Error('수납 저장에 실패했습니다.')),
            }
          );
        }),
      onSuccess: () => {
        if (refineRows && refineRows.length > 0) {
          setStatusOverlay((current) => {
            if (!(invoice.id in current)) return current;
            const copy = { ...current };
            delete copy[invoice.id];
            return copy;
          });
        }
        celebrateSuccess();
        showToast(`[${invoice.memberName}] 수납 완료 처리되었습니다.`, 'success');
      },
      onError: (message) => {
        pulseError();
        showToast(message, 'error');
      },
    });
  };

  // 청구 안내 텍스트 복사/공유 (Web Share API)
  const handleShare = async (invoice: InvoiceRecord) => {
    const payload = {
      orgName,
      memberName: invoice.memberName,
      billingYearMonth: invoice.billingYearMonth,
      amount: invoice.amount,
      dueDate: invoice.dueDate,
      bankName: '기업은행',
      accountNumber: '025-100234-01-098',
      accountHolder: orgName,
    };

    const shareData = generateInvoiceShareText(payload);

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareData.title,
          text: shareData.text,
        });
        showToast('청구서 안내가 공유되었습니다.', 'success');
        return;
      } catch {
        // 브라우저 취소 등 -> 클립보드로 폴백
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareData.title}\n\n${shareData.text}`);
      showToast('청구 안내문이 클립보드에 복사되었습니다.', 'success');
    } catch {
      showToast('클립보드 복사 권한이 없습니다.', 'warning');
    }
  };

  // 국세청 홈택스 전자세금계산서 일괄작성 CSV 원클릭 다운로드
  const handleDownloadHometaxCsv = () => {
    if (invoices.length === 0) {
      showToast('발행할 청구 내역이 없습니다.', 'warning');
      return;
    }

    const taxInvoices: TaxInvoice[] = invoices.map((inv) => {
      // 공급가액 10% 부가세 역산 (또는 과세 산정)
      const supplyAmount = Math.round(inv.amount / 1.1);
      const taxAmount = inv.amount - supplyAmount;

      return {
        invoiceType: '01',
        writeDate: todayIsoLocal(),
        supplier: {
          businessNumber: '123-45-67890',
          companyName: orgName,
          representativeName: '대표자',
          address: '서울특별시 강남구 테헤란로 123',
          businessType: '서비스',
          businessItem: '경영자문 및 교육',
          email: 'tax@moa-platform.com',
        },
        buyer: {
          buyerType: 'BUSINESS',
          registrationNumber: '220-81-62517',
          companyName: inv.memberName,
          representativeName: '대표',
          email1: 'finance@client.com',
        },
        items: [
          {
            day: todayIsoLocal().slice(8, 10),
            itemName: `${inv.billingYearMonth} 정기 정산 및 용역 대금`,
            supplyAmount,
            taxAmount,
          },
        ],
        claimType: inv.status === 'PAID' ? 'RECEIPT' : 'CLAIM',
      };
    });

    const csvString = generateHometaxTaxInvoiceCsv(taxInvoices);
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `hometax_tax_invoices_${todayIsoLocal()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('국세청 홈택스 일괄작성 CSV가 다운로드되었습니다.', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pt-2 pb-12">
      <MonthlyFeeQuickBar
        invoices={invoices}
        filter={feeFilter}
        onFilter={setFeeFilter}
        onPayFirstOpen={() => {
          const first = filterMonthlyFees(invoices, 'open')[0];
          if (first) handlePay(first);
        }}
      />
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-semibold mb-1.5">
            <Receipt className="w-3.5 h-3.5" />
            <span>엔터프라이즈 세무 & 미수금 채권 관리</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{title}</h1>
          <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          {/* 홈택스 CSV 다운로드 버튼 */}
          <Button
            type="button"
            variant="success"
            size="sm"
            onClick={handleDownloadHometaxCsv}
            className="gap-1.5 rounded-xl text-xs font-bold"
          >
            <Download className="w-4 h-4" />
            <span>홈택스 세금계산서 CSV</span>
          </Button>

          {/* 신규 청구서 발행 버튼 */}
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setIsNewInvoiceModalOpen(true)}
            className="gap-1.5 bg-blue-600 hover:bg-blue-700 rounded-xl text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>신규 청구 발행</span>
          </Button>
        </div>
      </div>

      <LocalStorageNoticeBanner featureName="세무 청구서 및 세금계산서" />

      {/* 미수금 에이징(Aging) 4구간 위젯 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 정상 (30일 이내) */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>정상 (30일 이내)</span>
            <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl font-black text-slate-900">
            {agingSummary.bucketTotals.current.toLocaleString('ko-KR')}원
          </div>
          <p className="text-[11px] text-slate-400">
            {agingSummary.bucketCounts.current}건 청구 진행 중
          </p>
        </div>

        {/* 주의 (31~60일) */}
        <div className="p-4 rounded-2xl bg-white border border-amber-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-amber-700 font-semibold">
            <span>주의 (31~60일 연체)</span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl font-black text-amber-950">
            {agingSummary.bucketTotals.days31To60.toLocaleString('ko-KR')}원
          </div>
          <p className="text-[11px] text-amber-600 font-medium">
            {agingSummary.bucketCounts.days31To60}건 | 1차 납부 독촉 권고
          </p>
        </div>

        {/* 경고 (61~90일) */}
        <div className="p-4 rounded-2xl bg-white border border-orange-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-orange-700 font-semibold">
            <span>경고 (61~90일 연체)</span>
            <span className="p-1.5 rounded-lg bg-orange-50 text-orange-600">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl font-black text-orange-950">
            {agingSummary.bucketTotals.days61To90.toLocaleString('ko-KR')}원
          </div>
          <p className="text-[11px] text-orange-600 font-medium">
            {agingSummary.bucketCounts.days61To90}건 | 공급 정지 및 내용증명
          </p>
        </div>

        {/* 위험 (90일 초과) */}
        <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-300 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-rose-700 font-semibold">
            <span>위험 (90일 초과 대손 위험)</span>
            <span className="p-1.5 rounded-lg bg-rose-100 text-rose-600">
              <ShieldAlert className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl font-black text-rose-950">
            {agingSummary.bucketTotals.over90.toLocaleString('ko-KR')}원
          </div>
          <p className="text-[11px] text-rose-600 font-bold">
            {agingSummary.bucketCounts.over90}건 | 대손충당금 및 법적 절차
          </p>
        </div>
      </div>

      {/* 탭 네비게이션 */}
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setActiveTab('invoices')}
            className={`min-h-0 h-auto px-0 pb-3 pt-1 rounded-none text-xs font-bold hover:bg-transparent ${
              activeTab === 'invoices'
                ? 'text-blue-600 border-b-2 border-blue-600 hover:text-blue-600'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <span>전체 청구 및 수납 원장 ({invoices.length})</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setActiveTab('aging')}
            className={`min-h-0 h-auto px-0 pb-3 pt-1 rounded-none text-xs font-bold hover:bg-transparent ${
              activeTab === 'aging'
                ? 'text-blue-600 border-b-2 border-blue-600 hover:text-blue-600'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <span>거래처별 미수금 에이징 분석 ({agingSummary.memberAgingList.length})</span>
          </Button>
        </div>
      </div>

      {/* 탭 1: 청구 및 수납 원장 */}
      {activeTab === 'invoices' && (
        <div className="space-y-4">
          {/* 검색 및 필터 바 */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex-1 w-full max-w-sm">
              <Input
                type="text"
                inputSize="sm"
                leftIcon={<Search className="w-4 h-4 text-slate-400" />}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="거래처명, 청구년월 검색"
                className="bg-slate-50 rounded-xl text-xs"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="납부 상태 필터"
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">전체 상태</option>
                <option value="PENDING">대기 중 (PENDING)</option>
                <option value="PAID">수납 완료 (PAID)</option>
                <option value="OVERDUE">연체 (OVERDUE)</option>
                <option value="WAIVED">면제 (WAIVED)</option>
              </select>
            </div>
          </div>

          {/* 테이블 */}
          {query.isLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
              <ListLoadingSkeleton />
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs py-8">
              <EmptyState
                title="미납된 청구서가 없습니다. 모든 수납이 완료되었습니다."
                description="새 청구가 생기면 이 목록에 바로 나타납니다."
              />
            </div>
          ) : (
            <StandardDataTable
              data={filteredInvoices}
              keyExtractor={(inv) => inv.id}
              columns={[
                {
                  key: 'id',
                  header: '청구번호',
                  className: 'font-mono font-bold text-slate-600',
                  render: (inv) => inv.id,
                },
                {
                  key: 'memberName',
                  header: '거래처 / 회원명',
                  className: 'font-bold text-slate-900',
                  render: (inv) => inv.memberName,
                },
                {
                  key: 'billingYearMonth',
                  header: '청구년월',
                  className: 'text-slate-600 font-medium',
                  render: (inv) => inv.billingYearMonth,
                },
                {
                  key: 'amount',
                  header: '청구 금액',
                  className: 'font-bold text-slate-900 tabular-nums',
                  render: (inv) => `${inv.amount.toLocaleString('ko-KR')}원`,
                },
                {
                  key: 'dueDate',
                  header: '납부 기한',
                  className: 'text-slate-600 font-mono',
                  render: (inv) => inv.dueDate,
                },
                {
                  key: 'status',
                  header: '상태',
                  render: (inv) => (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        inv.status === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700'
                          : inv.status === 'OVERDUE'
                          ? 'bg-rose-50 text-rose-700'
                          : inv.status === 'WAIVED'
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {inv.status === 'PAID' && <CheckCircle2 className="w-3 h-3" />}
                      {inv.status === 'OVERDUE' && <AlertTriangle className="w-3 h-3" />}
                      {inv.status === 'PENDING' && <Clock className="w-3 h-3" />}
                      <span>{inv.status}</span>
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: '실무 액션',
                  align: 'right',
                  render: (inv) => (
                    <div className="flex items-center justify-end gap-1.5">
                      {inv.status !== 'PAID' && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handlePay(inv)}
                          className="min-h-0 h-auto px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold"
                        >
                          수납 확인
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => handleShare(inv)}
                        className="min-h-0 h-auto px-2.5 py-1 rounded-lg text-xs font-medium gap-1"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>안내 복사</span>
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}
        </div>
      )}

      {/* 탭 2: 거래처별 미수금 에이징 분석 */}
      {activeTab === 'aging' && (
        <BillingInvoicingAgingTab agingSummary={agingSummary} />
      )}

      {/* 신규 청구서 발행 모달 */}
      {isNewInvoiceModalOpen && (
        <BillingInvoicingNewModal
          onClose={() => setIsNewInvoiceModalOpen(false)}
          onCreated={(newInv) => {
            if (refineRows) {
              mutateCreate(
                {
                  resource: 'billing_invoices',
                  values: {
                    member_id: newInv.memberId,
                    member_name: newInv.memberName,
                    amount: newInv.amount,
                    billing_year_month: newInv.billingYearMonth,
                    due_date: newInv.dueDate,
                    status: 'PENDING',
                  },
                },
                {
                  onSuccess: () => {
                    refetch();
                    setIsNewInvoiceModalOpen(false);
                    showToast(`[${newInv.memberName}] 청구서가 발행되었습니다.`, 'success');
                  },
                  onError: () => {
                    saveLocalInvoices([newInv, ...invoices]);
                    setIsNewInvoiceModalOpen(false);
                    showToast(`[${newInv.memberName}] 청구서가 로컬 발행되었습니다.`, 'info');
                  },
                }
              );
            } else {
              saveLocalInvoices([newInv, ...invoices]);
              setIsNewInvoiceModalOpen(false);
              showToast(`[${newInv.memberName}] 청구서가 발행되었습니다.`, 'success');
            }
          }}
        />
      )}
    </div>
  );
};
