import React, { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  PieChart,
  Plus,
  Scissors,
  Trash2,
} from 'lucide-react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { showToast } from '@/shared/feedback/uiFeedback';
import { EmptyState, LocalStorageNoticeBanner, SummaryMetricCard } from '@/shared/components';
import {
  AlertBanner,
  Button,
  FormField,
  FormModal,
  Input,
  Modal,
  PageListSkeleton,
  Select,
  StatusBadge,
} from '@/shared/components/ui';
import { useAsyncLock } from '@/shared/hooks';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import { formatCurrency } from '@/utils/formatters';
import { todayIsoLocal } from '@/shared/utils/localDate';
import {
  calculatePackageCancellationRefund,
  calculatePackageRealization,
  consumePackageUnits,
  summarizeStoreLiabilityPortfolio,
  type PackageSubItemType,
  type SoldPackageContract,
} from '../domain/packageSplitBillingEngine';
import {
  deletePackageSplitContract,
  listPackageSplitContracts,
  savePackageSplitContract,
} from '../services/packageSplitBillingStorage';

function newUuid(prefix: string): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function PackageSplitBillingManagementView() {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;

  const [packages, setPackages] = useState<SoldPackageContract[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncedToServer, setSyncedToServer] = useState(false);
  const [refundTargetPkg, setRefundTargetPkg] = useState<SoldPackageContract | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const { withLock, isLocked: busy } = useAsyncLock();

  // 신규 계약 폼 상태
  const [customerName, setCustomerName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [subName, setSubName] = useState('');
  const [subType, setSubType] = useState<PackageSubItemType>('session');
  const [subPrice, setSubPrice] = useState('');
  const [subUnits, setSubUnits] = useState('5');
  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');

  const loadContracts = useCallback(async () => {
    if (!orgId) {
      setPackages([]);
      setSyncedToServer(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await listPackageSplitContracts(orgId);
      setPackages(res.contracts);
      setSyncedToServer(res.syncedToServer);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : '복합 패키지 계약을 불러오지 못했습니다.'
      );
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void loadContracts();
  }, [loadContracts]);

  const portfolioSummary = summarizeStoreLiabilityPortfolio(packages);

  const isDirty =
    createOpen &&
    (customerName.trim() !== '' ||
      packageName.trim() !== '' ||
      subName.trim() !== '' ||
      subPrice.trim() !== '' ||
      productName.trim() !== '' ||
      productPrice.trim() !== '');

  const { handleModalConfirmClose } = useDirtyFormGuard({
    isDirty,
    confirmTitle: '패키지 등록 중단',
    confirmMessage: '입력한 계약 정보가 있습니다. 창을 닫으시겠습니까?',
  });

  const openCreate = () => {
    setCustomerName('');
    setPackageName('');
    setSubName('');
    setSubType('session');
    setSubPrice('');
    setSubUnits('5');
    setProductName('');
    setProductPrice('');
    setCreateOpen(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    const allocated1 = Math.max(0, Math.floor(Number(subPrice) || 0));
    const units1 = Math.max(1, Math.floor(Number(subUnits) || 1));
    const allocated2 = Math.max(0, Math.floor(Number(productPrice) || 0));

    if (!customerName.trim() || !packageName.trim() || !subName.trim() || allocated1 <= 0) {
      showToast('고객명, 패키지명, 기본 구성 항목과 금액을 입력해 주세요.', 'warning');
      return;
    }

    const subItems: SoldPackageContract['subItems'] = [
      {
        id: newUuid('sub'),
        name: subName.trim(),
        type: subType,
        allocatedPrice: allocated1,
        totalUnits: units1,
        consumedUnits: 0,
      },
    ];
    if (productName.trim() && allocated2 > 0) {
      subItems.push({
        id: newUuid('sub'),
        name: productName.trim(),
        type: 'session',
        allocatedPrice: allocated2,
        totalUnits: 1,
        consumedUnits: 0,
      });
    }

    const contract: SoldPackageContract = {
      id: newUuid('pkg'),
      customerName: customerName.trim(),
      packageName: packageName.trim(),
      totalPackagePrice: allocated1 + allocated2,
      soldAt: `${todayIsoLocal()}T00:00:00.000Z`,
      status: 'active',
      subItems,
    };

    await withLock(async () => {
      try {
        const res = await savePackageSplitContract(orgId, contract);
        setPackages((prev) => [res.contract, ...prev]);
        setSyncedToServer(res.syncedToServer);
        setCreateOpen(false);
        showToast('복합 패키지 계약이 등록되었습니다.', 'success');
      } catch (err) {
        showToast.error(err, '계약 등록에 실패했습니다.');
      }
    });
  };

  const handleConsume = async (pkg: SoldPackageContract, subId: string) => {
    if (!orgId) return;
    const updated = consumePackageUnits(pkg, subId, 1);
    await withLock(async () => {
      try {
        const res = await savePackageSplitContract(orgId, updated);
        setPackages((prev) => prev.map((p) => (p.id === pkg.id ? res.contract : p)));
        showToast('1회 이용 차감이 반영되었습니다.', 'success');
      } catch (err) {
        showToast.error(err, '이용 차감에 실패했습니다.');
      }
    });
  };

  const handleDelete = async (contractId: string) => {
    if (!orgId) return;
    await withLock(async () => {
      try {
        await deletePackageSplitContract(orgId, contractId);
        setPackages((prev) => prev.filter((p) => p.id !== contractId));
        showToast('패키지 계약이 삭제되었습니다.', 'success');
      } catch (err) {
        showToast.error(err, '계약 삭제에 실패했습니다.');
      }
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
              <PieChart className="w-5 h-5 text-slate-800" />
              복합 패키지 분할 매출 귀속 & 선수금 부채 관리
            </h1>
            <StatusBadge status={syncedToServer ? 'success' : 'warning'} size="sm">
              {syncedToServer ? '서버 동기화' : '로컬 기록 전용'}
            </StatusBadge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            결합 상품 일시불 결제액을 전액 매출로 잡지 않고 선수금 부채로 보관하여 회계 왜곡을 방어합니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-800 rounded-2xl text-xs font-bold border border-amber-200">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            선수금 부채 기준
          </div>
          <Button
            type="button"
            variant="primary"
            size="default"
            disabled={!orgId}
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openCreate}
          >
            패키지 계약 등록
          </Button>
        </div>
      </div>

      {!syncedToServer && <LocalStorageNoticeBanner featureName="복합 패키지 선수금 관리" />}

      {loadError && (
        <AlertBanner variant="error" title="계약 목록 조회 실패">
          {loadError}
        </AlertBanner>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SummaryMetricCard
          label="패키지 총 판매 결제액"
          value={formatCurrency(portfolioSummary.totalSoldVolume)}
          subtitle={`총 ${packages.length}건 계약`}
        />
        <SummaryMetricCard
          label="현재 선수금 부채 잔액"
          value={formatCurrency(portfolioSummary.totalCurrentUnearnedLiability)}
          variant="rose"
          subtitle="미제공 서비스 의무 부채"
        />
        <SummaryMetricCard
          label="실현된 누적 매출"
          value={formatCurrency(portfolioSummary.totalCumulativeRecognizedRevenue)}
          variant="emerald"
          subtitle="이용 소진에 따른 전입액"
        />
        <SummaryMetricCard
          label="전체 매출 실현율"
          value={`${portfolioSummary.overallRealizationRatePercent}%`}
          subtitle="소진 진행 지수"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">회원별 복합 패키지 소진 및 매출 귀속 현황</h2>
          <span className="text-xs text-slate-400 tabular-nums">총 {packages.length}개 계약</span>
        </div>

        {loading ? (
          <div className="p-4">
            <PageListSkeleton rows={3} />
          </div>
        ) : packages.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<PieChart className="w-8 h-8" />}
              title="등록된 복합 패키지 계약이 없습니다"
              description="코스 관리권과 홈케어 화장품 등을 묶은 패키지 계약을 등록해 선수금을 관리하세요."
              action={
                orgId
                  ? {
                      label: '패키지 계약 등록',
                      onClick: openCreate,
                      icon: <Plus className="w-4 h-4" />,
                    }
                  : undefined
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {packages.map((pkg) => {
              const realization = calculatePackageRealization(pkg);

              return (
                <div key={pkg.id} className="p-5 space-y-4 hover:bg-slate-50/50 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-slate-800 text-sm">
                          {pkg.customerName} 회원
                        </span>
                        <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full">
                          {pkg.packageName}
                        </span>
                        <span className="text-xs font-mono text-slate-400 tabular-nums">
                          (결제: {formatCurrency(pkg.totalPackagePrice)})
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 tabular-nums">
                        결제일: {pkg.soldAt.slice(0, 10)} · 현재 실현 매출:{' '}
                        <strong className="text-emerald-600">
                          {formatCurrency(realization.totalRecognizedRevenue)}
                        </strong>{' '}
                        · 남은 선수금:{' '}
                        <strong className="text-rose-600">
                          {formatCurrency(realization.remainingUnearnedLiability)}
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setRefundTargetPkg(pkg)}
                        leftIcon={<Scissors className="w-3.5 h-3.5" />}
                      >
                        환불금 산출
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-md"
                        disabled={busy}
                        aria-label="패키지 계약 삭제"
                        onClick={() => void handleDelete(pkg.id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {pkg.subItems.map((item) => {
                      const percent = Math.min(
                        100,
                        Math.round((item.consumedUnits / Math.max(1, item.totalUnits)) * 100)
                      );
                      const unitPrice = Math.round(item.allocatedPrice / Math.max(1, item.totalUnits));

                      return (
                        <div
                          key={item.id}
                          className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-100 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <strong className="text-slate-800">{item.name}</strong>
                            <span className="text-slate-500 font-mono tabular-nums">
                              {item.consumedUnits} / {item.totalUnits}{' '}
                              {item.type === 'session' ? '회' : '일'} ({percent}%)
                            </span>
                          </div>

                          <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-slate-900 h-full rounded-full transition-all"
                              style={{ width: `${percent}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 tabular-nums">
                            <span>
                              배분금: {formatCurrency(item.allocatedPrice)} (단위{' '}
                              {formatCurrency(unitPrice)})
                            </span>
                            {item.type === 'session' && item.consumedUnits < item.totalUnits && (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                disabled={busy}
                                onClick={() => void handleConsume(pkg, item.id)}
                                className="min-h-0 h-auto px-2 py-0.5 rounded-lg text-[11px] font-bold"
                              >
                                +1회 이용 차감
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <FormModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="신규 복합 패키지 계약 등록"
        onSubmit={handleCreate}
        submitLabel="계약 등록"
        isSubmitting={busy}
        dirty={isDirty}
        confirmClose={handleModalConfirmClose}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="회원명" required>
            <Input
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="예: 김민지"
            />
          </FormField>
          <FormField label="패키지명" required>
            <Input
              required
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              placeholder="예: 리프팅 5회 + 홈케어 세트"
            />
          </FormField>
        </div>

        <FormField label="기본 관리 구성명" required>
          <Input
            required
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            placeholder="예: 윤곽 리프팅 관리"
          />
        </FormField>

        <div className="grid grid-cols-3 gap-3">
          <FormField label="유형">
            <Select
              value={subType}
              onChange={(e) => setSubType(e.target.value as PackageSubItemType)}
              aria-label="구성 유형"
            >
              <option value="session">회차권</option>
              <option value="period_days">기간권(일)</option>
            </Select>
          </FormField>
          <FormField label="배분 금액(원)" required>
            <Input
              required
              type="number"
              min={1}
              value={subPrice}
              onChange={(e) => setSubPrice(e.target.value)}
              placeholder="450000"
              className="tabular-nums"
            />
          </FormField>
          <FormField label="총 단위" required>
            <Input
              required
              type="number"
              min={1}
              value={subUnits}
              onChange={(e) => setSubUnits(e.target.value)}
              className="tabular-nums"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <FormField label="동봉 상품명 (선택)">
            <Input
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="예: 에스테틱 수분 키트"
            />
          </FormField>
          <FormField label="동봉 상품 배분액 (선택)">
            <Input
              type="number"
              min={0}
              value={productPrice}
              onChange={(e) => setProductPrice(e.target.value)}
              placeholder="150000"
              className="tabular-nums"
            />
          </FormField>
        </div>
      </FormModal>

      <Modal
        isOpen={Boolean(refundTargetPkg)}
        onClose={() => setRefundTargetPkg(null)}
        title="공정위 기준 중도 해지 정산서"
        maxWidth="md"
        footer={
          <Button
            type="button"
            variant="primary"
            size="default"
            onClick={() => setRefundTargetPkg(null)}
            className="w-full"
          >
            닫기
          </Button>
        }
      >
        {refundTargetPkg &&
          (() => {
            const refund = calculatePackageCancellationRefund(refundTargetPkg);
            return (
              <div className="p-6 space-y-3 text-xs tabular-nums">
                <div className="bg-slate-50 p-3.5 rounded-2xl space-y-2 text-slate-600">
                  <div className="flex justify-between">
                    <span>계약 패키지</span>
                    <strong className="text-slate-800">{refundTargetPkg.packageName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>일시불 결제총액</span>
                    <span className="font-bold">{formatCurrency(refund.totalPaid)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600">
                    <span>현재까지 실현된 이용 매출</span>
                    <span className="font-bold">- {formatCurrency(refund.recognizedRevenue)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-slate-800">
                    <span>미실현 선수금 잔액</span>
                    <span>{formatCurrency(refund.unearnedLiability)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600">
                    <span>법정 위약금 (총액의 10%)</span>
                    <span className="font-bold">- {formatCurrency(refund.penaltyFee)}</span>
                  </div>
                </div>

                <div className="bg-rose-50/70 p-4 rounded-2xl border border-rose-100 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-rose-800 font-bold">최종 환불 지급 기준액</div>
                    <div className="text-[11px] text-slate-500">선수금 잔액 - 위약금 10%</div>
                  </div>
                  <div className="text-xl font-black text-rose-600 tabular-nums">
                    {formatCurrency(refund.refundAmount)}
                  </div>
                </div>
              </div>
            );
          })()}
      </Modal>
    </div>
  );
}
