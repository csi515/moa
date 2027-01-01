import React, { Suspense, lazy, useState, useMemo, useEffect } from 'react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { usePermissions } from '@/core/auth/usePermissions';
import { getCustomerLabel } from '@/core/industry/industryUi';
import { useModuleLabels } from '@/core/labels';
import { StudentService } from '@/core/students';
import { TuitionService } from '@/capabilities/billing/finance/services/tuitionService';
import { buildCombinedBillingWorkData } from '@/capabilities/billing/finance/combinedBillingWork';
import { type MonthlyTuitionWorkFilter } from '@/capabilities/billing/finance/monthlyTuitionStatus';
import { calculateUnifiedMonthlyRevenue } from '@/capabilities/billing/finance/unifiedMonthlyRevenue';
import { billingStorage } from '@/capabilities/billing/infrastructure/billingStorage';
import { useTuitionInvoicePayment } from '@/capabilities/billing/finance/application/useTuitionInvoicePayment';
import type { TuitionInvoice } from '@/capabilities/billing/finance/billingLedgerTypes';
import type { PaymentMethod } from '@/capabilities/billing/finance/paymentMethod';
import type { Student } from '@/types/customer';
import { useStorageRefresh, STORAGE_REFRESH_DOMAINS } from '@/hooks/useStorageRefresh';
import { STORAGE_KEYS } from '@/services/adapters/storageKeys';
import { buildYearMonthOptions, toLocalYearMonth } from '@/capabilities/billing/finance/categories';
import { CreditCard, Building, AlertCircle, Copy, Check, Ticket } from 'lucide-react';
import { settingsStorage } from '@/services/storage/settingsStorage';
import { formatBankAccountText } from '@/capabilities/billing/finance/paymentMethodLabels';
import { useClipboard } from '@/shared/hooks';
import { Button, FormField, Input, Modal } from '@/shared/components/ui';
import { PageHeader } from '@/shared/components';
import { cn } from '@/shared/lib/utils';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
const CombinedPaymentModal = lazy(() =>
  import('./CombinedPaymentModal').then((m) => ({ default: m.CombinedPaymentModal }))
);
import { todayIsoLocal } from '@/shared/utils/localDate';
import { TuitionSummaryCards, type TuitionSummaryFilterType } from './TuitionSummaryCards';
import { TuitionFilterBar } from './TuitionFilterBar';
import { TuitionCombinedBillingView } from './TuitionCombinedBillingView';
import { TuitionInvoiceListView } from './TuitionInvoiceListView';
import { TuitionPaymentModal } from './TuitionPaymentModal';
import { ViewMode } from './tuitionViewTypes';
import { filterInvoices } from '@/domain/billing/invoiceFilterPredicate';
import { getCurrentYearMonth, formatYearMonthLabel } from './tuitionUtils';

export const TuitionManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { showToast, setSelectedStudentId, setActiveTab } = useApp();
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const customerLabel = labels.customer.singular || getCustomerLabel(industry);
  const { submit: submitInvoicePayment, submitting: invoicePaymentSubmitting } =
    useTuitionInvoicePayment(customerLabel);
  const refreshKey = useStorageRefresh([
    ...STORAGE_REFRESH_DOMAINS.finance,
    STORAGE_KEYS.TEXTBOOK_SALES,
    STORAGE_KEYS.TEXTBOOK_PAYMENTS,
  ]);

  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [combinedStatusFilter, setCombinedStatusFilter] = useState<MonthlyTuitionWorkFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('combined');

  const [combinedStudentForPay, setCombinedStudentForPay] = useState<Student | null>(null);
  const [payModalInvoice, setPayModalInvoice] = useState<TuitionInvoice | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('onsite_card');
  const [payMemo, setPayMemo] = useState('');
  const [payDate, setPayDate] = useState(todayIsoLocal);
  const [cashReceiptIssued, setCashReceiptIssued] = useState(false);
  const [settings, setSettingsState] = useState(() => settingsStorage.getSettings());
  const bankAccountText = formatBankAccountText(settings.bankAccount);
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [bankForm, setBankForm] = useState({
    bank: typeof settings.bankAccount === 'object' && settings.bankAccount ? settings.bankAccount.bank || '' : '',
    accountNumber: typeof settings.bankAccount === 'object' && settings.bankAccount ? settings.bankAccount.accountNumber || '' : typeof settings.bankAccount === 'string' ? settings.bankAccount : '',
    holder: typeof settings.bankAccount === 'object' && settings.bankAccount ? settings.bankAccount.holder || '' : '',
  });
  const { copied: copiedAccount, copy: copyAccount } = useClipboard({
    timeout: 2000,
    onSuccess: () => showToast('수납 계좌가 복사되었습니다.', 'success'),
  });

  const handleSaveBank = () => {
    const updated = settingsStorage.saveSettings({
      ...settings,
      bankAccount: {
        bank: bankForm.bank.trim(),
        accountNumber: bankForm.accountNumber.trim(),
        holder: bankForm.holder.trim(),
      },
    });
    setSettingsState(updated);
    setIsBankModalOpen(false);
    showToast('수납 계좌가 성공적으로 저장되었습니다.', 'success');
  };

  const handleCopyBank = async () => {
    if (!bankAccountText) return;
    await copyAccount(bankAccountText);
  };

  const invoices = useMemo(() => TuitionService.getInvoices(), [refreshKey]);
  const students = useMemo(() => StudentService.getStudents(), [refreshKey]);
  const textbookSales = useMemo(() => TuitionService.getTextbookSales(), [refreshKey]);
  const incomeEntries = useMemo(() => billingStorage.getIncomeEntries(), [refreshKey]);

  const combinedFilteredCount = useMemo(
    () =>
      buildCombinedBillingWorkData(students, invoices, selectedMonth, {
        searchQuery,
        statusFilter: combinedStatusFilter,
      }).students.length,
    [students, invoices, selectedMonth, searchQuery, combinedStatusFilter]
  );

  const combinedStatusCounts = useMemo(
    () => buildCombinedBillingWorkData(students, invoices, selectedMonth).counts,
    [students, invoices, selectedMonth]
  );

  const monthOptions = useMemo(
    () =>
      buildYearMonthOptions({
        dataYearMonths: invoices.map((i) => i.yearMonth),
        futureMonths: 0,
      }),
    [invoices]
  );

  useEffect(() => {
    if (selectedMonth > toLocalYearMonth()) return;
    let cancelled = false;
    void TuitionService.ensureMonthlyInvoicesForMonth(selectedMonth).catch((err) => {
      if (cancelled) return;
      showToast.error(err, '월회비 청구를 준비하지 못했습니다.');
    });
    return () => {
      cancelled = true;
    };
  }, [selectedMonth, showToast]);

  const filteredInvoices = useMemo(() => {
    return filterInvoices(invoices, {
      selectedMonth,
      statusFilter,
      searchQuery,
    });
  }, [invoices, selectedMonth, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const unified = calculateUnifiedMonthlyRevenue({
      month: selectedMonth,
      invoices,
      textbookSales,
      incomeEntries,
    });
    return {
      totalBilled: unified.totalBilled,
      totalPaid: unified.totalCollected,
      totalUnpaid: unified.totalUnpaid,
      collectionRate: unified.collectionRate,
      unpaidCount: unified.unpaidCount,
      totalCount: unified.totalCount,
      sessionPassPaid: unified.sessionPassPaid,
    };
  }, [invoices, textbookSales, incomeEntries, selectedMonth]);

  const activeSummaryFilter: TuitionSummaryFilterType = useMemo(() => {
    if (viewMode === 'invoices') {
      if (statusFilter === 'unpaid') return 'unpaid';
      if (statusFilter === 'paid') return 'paid';
      return 'all';
    } else {
      if (combinedStatusFilter === 'unpaid') return 'unpaid';
      if (combinedStatusFilter === 'paid') return 'paid';
      return 'all';
    }
  }, [viewMode, statusFilter, combinedStatusFilter]);

  const handleSummaryCardFilterChange = (filter: TuitionSummaryFilterType) => {
    if (filter === 'unpaid') {
      setStatusFilter('unpaid');
      setCombinedStatusFilter('unpaid');
    } else if (filter === 'paid') {
      setStatusFilter('paid');
      setCombinedStatusFilter('paid');
    } else {
      setStatusFilter('ALL');
      setCombinedStatusFilter('all');
    }
  };

  const isUnpaidActive =
    viewMode === 'invoices' ? statusFilter === 'unpaid' : combinedStatusFilter === 'unpaid';

  const handleToggleUnpaidFilter = () => {
    if (viewMode === 'invoices') {
      const next = statusFilter === 'unpaid' ? 'ALL' : 'unpaid';
      setStatusFilter(next);
      setCombinedStatusFilter(next === 'unpaid' ? 'unpaid' : 'all');
    } else {
      const next = combinedStatusFilter === 'unpaid' ? 'all' : 'unpaid';
      setCombinedStatusFilter(next);
      setStatusFilter(next === 'unpaid' ? 'unpaid' : 'ALL');
    }
  };

  const handleViewModeChange = (nextMode: ViewMode) => {
    setViewMode(nextMode);
    if (isUnpaidActive) {
      if (nextMode === 'invoices') {
        setStatusFilter('unpaid');
      } else {
        setCombinedStatusFilter('unpaid');
      }
    }
  };

  const handleOpenPayModal = (inv: TuitionInvoice) => {
    setPayModalInvoice(inv);
    setPayAmount(inv.unpaidAmount);
    setPayMethod('onsite_card');
    setPayMemo('');
    setPayDate(todayIsoLocal());
    setCashReceiptIssued(false);
  };

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await submitInvoicePayment({
      invoice: payModalInvoice,
      amount: payAmount,
      method: payMethod,
      memo: payMemo,
      paymentDate: payDate,
      cashReceiptIssued,
    });
    if (ok) setPayModalInvoice(null);
  };

  const handleSelectStudentFromInvoice = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveTab('students');
  };

  return (
    <div className={cn(embedded ? 'space-y-4 pb-2' : DESKTOP_CONTAINERS.wide, 'space-y-4 pb-4')}>
      {embedded ? (
        <TuitionSummaryCards
          selectedMonth={formatYearMonthLabel(selectedMonth)}
          stats={stats}
          activeFilter={activeSummaryFilter}
          onFilterChange={handleSummaryCardFilterChange}
        />
      ) : (
        <>
          <PageHeader
            icon={<CreditCard className="w-5 h-5 text-slate-700" strokeWidth={1.5} />}
            title="수강료 수납 및 청구"
            description={`${customerLabel}별 수강료 납부 현황 조회와 즉시 수납 처리`}
          />
          <TuitionSummaryCards
          selectedMonth={formatYearMonthLabel(selectedMonth)}
          stats={stats}
          activeFilter={activeSummaryFilter}
          onFilterChange={handleSummaryCardFilterChange}
        />
        </>
      )}

      {/* 수납 계좌 & 회차권 관리 슬림 인라인 뱃지 */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-lg text-xs text-slate-700">
        <div className="hidden sm:flex items-center gap-2 min-w-0">
          <Building className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="font-semibold text-slate-900 shrink-0">수납 계좌:</span>
          {bankAccountText ? (
            <span className="font-mono text-slate-800 truncate">{bankAccountText}</span>
          ) : (
            <span className="text-amber-700 font-medium">계좌 미등록 (클릭하여 등록)</span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0">
          <div className="hidden sm:flex items-center gap-1.5">
            {bankAccountText ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyBank}
                className="min-h-0 h-auto px-2 py-0.5 rounded-md text-[11px] font-medium gap-1"
              >
                {copiedAccount ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-slate-400" />}
                <span>{copiedAccount ? '복사됨' : '복사'}</span>
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsBankModalOpen(true)}
              className="min-h-0 h-auto px-2 py-0.5 rounded-md text-[11px] font-medium"
            >
              {bankAccountText ? '설정' : '계좌 등록'}
            </Button>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setActiveTab('passes')}
            className="min-h-[36px] sm:min-h-0 sm:h-auto px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-md text-[11px] font-bold gap-1 text-slate-700 border-slate-200 bg-white hover:bg-slate-100 ml-auto sm:ml-0"
          >
            <Ticket className="w-3 h-3" />
            <span>회차권 관리</span>
          </Button>
        </div>
      </div>

      <TuitionFilterBar
        customerLabel={customerLabel}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        selectedMonth={selectedMonth}
        onSelectedMonthChange={setSelectedMonth}
        monthOptions={monthOptions}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        combinedStatusFilter={combinedStatusFilter}
        onCombinedStatusFilterChange={setCombinedStatusFilter}
        combinedStatusCounts={combinedStatusCounts}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        filteredInvoicesCount={filteredInvoices.length}
        studentsCount={combinedFilteredCount}
        unpaidCount={stats.unpaidCount}
        isUnpaidActive={isUnpaidActive}
        onToggleUnpaidFilter={handleToggleUnpaidFilter}
      />

      {viewMode === 'combined' ? (
        <TuitionCombinedBillingView
          hideFilterBar
          customerLabel={customerLabel}
          students={students}
          selectedMonth={selectedMonth}
          searchQuery={searchQuery}
          onSelectStudent={handleSelectStudentFromInvoice}
          onCombinedPay={setCombinedStudentForPay}
          onOpenStudents={() => setActiveTab('students')}
          statusFilter={combinedStatusFilter}
          onStatusFilterChange={setCombinedStatusFilter}
        />
      ) : (
        <TuitionInvoiceListView
          customerLabel={customerLabel}
          filteredInvoices={filteredInvoices}
          students={students}
          onSelectStudent={handleSelectStudentFromInvoice}
          onOpenPayModal={handleOpenPayModal}
        />
      )}

      {combinedStudentForPay && (
        <Suspense fallback={null}>
          <CombinedPaymentModal
            customerLabel={customerLabel}
            student={combinedStudentForPay}
            yearMonth={selectedMonth}
            onSuccess={() => {
              setCombinedStudentForPay(null);
            }}
            onClose={() => setCombinedStudentForPay(null)}
          />
        </Suspense>
      )}

      {payModalInvoice && (
        <Suspense fallback={null}>
          <CombinedPaymentModal
            customerLabel={customerLabel}
            student={{ id: payModalInvoice.studentId, name: payModalInvoice.studentName }}
            yearMonth={payModalInvoice.yearMonth}
            initialInvoiceId={payModalInvoice.id}
            onSuccess={() => setPayModalInvoice(null)}
            onClose={() => setPayModalInvoice(null)}
          />
        </Suspense>
      )}
      {isBankModalOpen && (
        <Modal
          isOpen={isBankModalOpen}
          onClose={() => setIsBankModalOpen(false)}
          title="수납 계좌 설정"
          maxWidth="sm"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button type="button" variant="outline" size="default" onClick={() => setIsBankModalOpen(false)}>
                취소
              </Button>
              <Button type="submit" form="tuition-bank-form" variant="primary" size="default">
                저장
              </Button>
            </div>
          }
        >
          <form
            id="tuition-bank-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveBank();
            }}
            className="p-4 sm:p-5 space-y-3"
          >
            <FormField label="은행명">
              <Input
                type="text"
                value={bankForm.bank}
                onChange={(e) => setBankForm((prev) => ({ ...prev, bank: e.target.value }))}
                placeholder="예: 국민은행, 신한은행"
              />
            </FormField>
            <FormField label="계좌번호" required>
              <Input
                type="text"
                required
                value={bankForm.accountNumber}
                onChange={(e) => setBankForm((prev) => ({ ...prev, accountNumber: e.target.value }))}
                placeholder="예: 123-456-789012"
                className="font-mono"
              />
            </FormField>
            <FormField label="예금주">
              <Input
                type="text"
                value={bankForm.holder}
                onChange={(e) => setBankForm((prev) => ({ ...prev, holder: e.target.value }))}
                placeholder="예: 모모 스튜디오"
              />
            </FormField>
          </form>
        </Modal>
      )}
    </div>
  );
};
