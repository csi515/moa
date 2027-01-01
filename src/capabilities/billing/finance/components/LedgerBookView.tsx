import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit,
  Lock,
  Plus,
  Receipt,
  Search,
  Save,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { createTenantQueryKey } from '@/core/query/tenantQueryKeys';
import {
  closeMonthlyLedger,
  fetchMonthlyLedgerClosing,
  reopenMonthlyLedger,
} from '../services/monthlyLedgerClosingService';
import { todayIsoLocal, yearMonthLocal } from '@/shared/utils/localDate';
import { showToast, openConfirmDialog } from '@/shared/feedback/uiFeedback';
import { useEscapeKey } from '@/shared/hooks/useMoaHotkeys';
import { usePermissions } from '@/core/auth/usePermissions';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { billingStorage } from '@/capabilities/billing/infrastructure/billingStorage';
import type {
  ExpenseCategory,
  PaymentMethod,
} from '@/capabilities/billing/finance/billingLedgerTypes';
import { formatCurrency } from '@/utils/formatters';
import {
  buildYearMonthOptions,
  getCategoryLabel,
  getExpenseCategories,
  getIncomeCategories,
} from '@/capabilities/billing/finance/categories';
import { getTeacherPayrollSettlements } from '@/capabilities/billing/finance/teacherPayroll';
import type { FinanceExpense, IncomeEntry } from '@/capabilities/billing/finance/types';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { StandardDataTable, type StandardColumn } from '@/shared/components';
import { AlertBanner, Button, EmptyState, FilterTabs, Input, Modal, Select, StatusBadge } from '@/shared/components/ui';
import { FinanceAccessDenied } from './FinanceAccessDenied';

export type LedgerKind = 'income' | 'expense';
export type LedgerKindFilter = 'all' | LedgerKind;

interface LedgerRow {
  uid: string;
  id: string;
  kind: LedgerKind;
  date: string;
  category: string;
  categoryLabel: string;
  description: string;
  counterparty: string;
  paymentMethod: PaymentMethod;
  amount: number;
  memo: string;
  isLinked: boolean;
  isLinkedEditLocked: boolean;
  linkedBadge: string | null;
  rawIncome?: IncomeEntry;
  rawExpense?: FinanceExpense;
}

const PAYROLL_RELATED_CATEGORIES = new Set(['teacher_salary', 'instructor_fee', 'salary']);

const LINKED_INCOME_BADGES: Record<string, string> = {
  tuition: '수강료 연동',
  textbook: '교재 연동',
  session_pass: '회차권 연동',
  retail: '상품 판매',
  booking: '예약 연동',
};

function getLinkedIncomeBadge(sourceType?: IncomeEntry['sourceType']): string | null {
  return sourceType ? (LINKED_INCOME_BADGES[sourceType] ?? null) : null;
}

function getPaymentMethodLabel(method?: PaymentMethod): string {
  if (method === 'card') return '카드';
  if (method === 'transfer') return '이체';
  if (method === 'cash') return '현금';
  return '기타';
}

export interface LedgerBookViewProps {
  embedded?: boolean;
  initialKind?: LedgerKindFilter;
}

export const LedgerBookView: React.FC<LedgerBookViewProps> = ({
  embedded = false,
  initialKind = 'all',
}) => {
  const { industry, isOwner } = usePermissions();
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;
  const queryClient = useQueryClient();
  const refreshKey = useStorageRefresh('finance');
  const settingsRefreshKey = useStorageRefresh('settings');

  const currentSettings = useMemo(() => billingStorage.getSettings(), [settingsRefreshKey]);
  const incomeCategories = useMemo(
    () => getIncomeCategories(industry, currentSettings?.customIncomeCategories),
    [industry, currentSettings?.customIncomeCategories]
  );
  const expenseCategories = useMemo(
    () => getExpenseCategories(industry, currentSettings?.customExpenseCategories),
    [industry, currentSettings?.customExpenseCategories]
  );

  const [selectedMonth, setSelectedMonth] = useState(yearMonthLocal());
  const [kindFilter, setKindFilter] = useState<LedgerKindFilter>(initialKind);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [isClosingBusy, setIsClosingBusy] = useState(false);

  const closingQueryKey = useMemo(
    () => createTenantQueryKey(orgId, 'monthly_ledger_closing', selectedMonth),
    [orgId, selectedMonth]
  );

  const {
    data: monthClosing,
    isError: isClosingError,
    refetch: refetchClosing,
  } = useQuery({
    queryKey: closingQueryKey,
    enabled: Boolean(orgId),
    staleTime: 15_000,
    queryFn: async () => {
      if (!orgId) return null;
      return fetchMonthlyLedgerClosing(orgId, selectedMonth);
    },
  });

  const isMonthLocked = Boolean(monthClosing?.isLocked);

  useEffect(() => {
    setKindFilter(initialKind);
    setCurrentPage(1);
  }, [initialKind]);

  // CRUD Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalKind, setModalKind] = useState<LedgerKind>('income');
  const [editingRow, setEditingRow] = useState<LedgerRow | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    date: todayIsoLocal(),
    category: incomeCategories[0]?.value || 'other',
    amount: 100000,
    description: '',
    counterparty: '',
    paymentMethod: 'transfer' as PaymentMethod,
    memo: '',
  });

  const incomeEntries = useMemo(() => billingStorage.getIncomeEntries(), [refreshKey]);
  const expenses = useMemo(() => billingStorage.getExpenses(), [refreshKey]);

  const monthOptions = useMemo(
    () =>
      buildYearMonthOptions({
        dataYearMonths: [
          ...incomeEntries.map((e) => e.date?.slice(0, 7)),
          ...expenses.map((e) => e.date?.slice(0, 7)),
        ],
      }),
    [incomeEntries, expenses]
  );

  // 선택된 월 기준 통합 행 변환
  const monthRows = useMemo<LedgerRow[]>(() => {
    const incRows: LedgerRow[] = incomeEntries
      .filter((e) => !selectedMonth || (typeof e?.date === 'string' && e.date.startsWith(selectedMonth)))
      .map((e) => {
        const linkedBadge = getLinkedIncomeBadge(e.sourceType);
        const isLinkedEditLocked = e.sourceType === 'tuition' || e.sourceType === 'textbook';
        return {
          uid: `inc:${e.id}`,
          id: e.id,
          kind: 'income',
          date: e.date || '',
          category: e.category,
          categoryLabel: getCategoryLabel(incomeCategories, e.category),
          description: e.description || '',
          counterparty: e.payer || '',
          paymentMethod: e.paymentMethod || 'transfer',
          amount: Number(e.amount) || 0,
          memo: e.memo || '',
          isLinked: Boolean(linkedBadge),
          isLinkedEditLocked,
          linkedBadge,
          rawIncome: e,
        };
      });

    const expRows: LedgerRow[] = expenses
      .filter((e) => !selectedMonth || (typeof e?.date === 'string' && e.date.startsWith(selectedMonth)))
      .map((e) => {
        const isPayroll = e.settlementKind === 'teacher_payroll';
        return {
          uid: `exp:${e.id}`,
          id: e.id,
          kind: 'expense',
          date: e.date || '',
          category: e.category,
          categoryLabel: getCategoryLabel(expenseCategories, e.category),
          description: e.description || '',
          counterparty: e.recipient || e.vendor || '',
          paymentMethod: e.paymentMethod || 'card',
          amount: Number(e.amount) || 0,
          memo: e.memo || '',
          isLinked: isPayroll,
          isLinkedEditLocked: false,
          linkedBadge: isPayroll ? '강사 정산' : null,
          rawExpense: e,
        };
      });

    return [...incRows, ...expRows].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.id.localeCompare(a.id);
    });
  }, [incomeEntries, expenses, selectedMonth, incomeCategories, expenseCategories]);

  // 월별 요약 수치 (항상 선택 월 전체 기준)
  const monthSummary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    for (const row of monthRows) {
      if (row.kind === 'income') totalIncome += row.amount;
      else totalExpense += row.amount;
    }
    return {
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      totalCount: monthRows.length,
    };
  }, [monthRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthRows.filter((row) => {
      if (kindFilter !== 'all' && row.kind !== kindFilter) return false;
      if (q) {
        const hay = `${row.description} ${row.counterparty} ${row.categoryLabel} ${row.memo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [monthRows, kindFilter, searchQuery]);

  // 페이지네이션 계산 및 자동 보정
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const handleOpenCreate = (kind: LedgerKind) => {
    if (isMonthLocked) {
      showToast(`${selectedMonth} 월은 마감 잠금 상태입니다. 수정하려면 마감을 해제하세요.`, 'warning');
      return;
    }
    setEditingRow(null);
    setModalKind(kind);
    const defaultCats = kind === 'income' ? incomeCategories : expenseCategories;
    const today = todayIsoLocal();
    setFormData({
      date: today.startsWith(selectedMonth) ? today : `${selectedMonth}-01`,
      category: defaultCats[0]?.value || 'other',
      amount: kind === 'income' ? 100000 : 50000,
      description: '',
      counterparty: '',
      paymentMethod: kind === 'income' ? 'transfer' : 'card',
      memo: '',
    });
    setIsModalOpen(true);
  };

  const handleModalKindChange = (nextKind: LedgerKind) => {
    if (editingRow) return;
    setModalKind(nextKind);
    const nextCats = nextKind === 'income' ? incomeCategories : expenseCategories;
    setFormData((prev) => ({
      ...prev,
      category: nextCats[0]?.value || 'other',
      paymentMethod: nextKind === 'income' ? 'transfer' : 'card',
    }));
  };

  const handleOpenEdit = (row: LedgerRow) => {
    if (isMonthLocked) {
      showToast(`${selectedMonth} 월은 마감 잠금 상태입니다. 먼저 마감을 해제하세요.`, 'warning');
      return;
    }
    if (row.isLinkedEditLocked) {
      showToast('수납 연동 수입은 수납 화면에서 수정·삭제하세요.', 'warning');
      return;
    }
    setEditingRow(row);
    setModalKind(row.kind);
    setFormData({
      date: row.date,
      category: row.category,
      amount: row.amount,
      description: row.description,
      counterparty: row.counterparty,
      paymentMethod: row.paymentMethod,
      memo: row.memo,
    });
    setIsModalOpen(true);
  };

  const handleDelete = (row: LedgerRow) => {
    if (isMonthLocked) {
      showToast(`${selectedMonth} 월은 마감 잠금 상태입니다. 먼저 마감을 해제하세요.`, 'warning');
      return;
    }
    if (row.kind === 'income') {
      const linked = row.isLinkedEditLocked;
      openConfirmDialog({
        title: linked ? '수납 연동 수입 삭제' : '수입 항목 삭제',
        message: linked
          ? `'${row.description}'을(를) 삭제하면 학생 납부·미납 잔액도 함께 되돌립니다. 계속할까요?`
          : `'${row.description}' 수입(${formatCurrency(row.amount)})을 삭제하시겠습니까?`,
        isDestructive: true,
        confirmText: '삭제하기',
        onConfirm: () => {
          billingStorage.deleteIncomeEntry(row.id);
          showToast(
            linked ? '연동 납부와 수입이 함께 취소되었습니다.' : '수입 내역이 삭제되었습니다.',
            'info'
          );
        },
      });
      return;
    }

    openConfirmDialog({
      title: '지출 항목 삭제',
      message: `'${row.description}' 지출 내역(${formatCurrency(row.amount)})을 삭제하시겠습니까?`,
      isDestructive: true,
      confirmText: '삭제하기',
      onConfirm: () => {
        billingStorage.deleteExpense(row.id);
        showToast('지출 내역이 삭제되었습니다.', 'info');
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (isMonthLocked && formData.date.slice(0, 7) === selectedMonth) {
      showToast(`${selectedMonth} 월은 마감 잠금 상태입니다. 먼저 마감을 해제하세요.`, 'warning');
      return;
    }
    if (!formData.description.trim()) {
      showToast(modalKind === 'income' ? '수입 적요를 입력해주세요.' : '지출 적요를 입력해주세요.', 'warning');
      return;
    }

    if (modalKind === 'income') {
      setIsSubmitting(true);
      try {
        billingStorage.saveIncomeEntry({
          ...(editingRow ? { id: editingRow.id } : {}),
          date: formData.date,
          category: formData.category,
          amount: Number(formData.amount) || 0,
          description: formData.description.trim(),
          payer: formData.counterparty.trim(),
          paymentMethod: formData.paymentMethod,
          memo: formData.memo.trim(),
          sourceType: 'manual',
        });
        showToast(
          editingRow ? '수입 내역이 수정되었습니다.' : '신규 수입이 등록되었습니다.',
          'success'
        );
        setIsModalOpen(false);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const persistExpense = () => {
      setIsSubmitting(true);
      try {
        billingStorage.saveExpense({
          ...(editingRow ? { id: editingRow.id } : {}),
          date: formData.date,
          category: formData.category as ExpenseCategory,
          amount: Number(formData.amount) || 0,
          description: formData.description.trim(),
          recipient: formData.counterparty.trim(),
          paymentMethod: formData.paymentMethod,
          memo: formData.memo.trim(),
        });
        showToast(
          editingRow ? '지출 내역이 수정되었습니다.' : '신규 지출이 등록되었습니다.',
          'success'
        );
        setIsModalOpen(false);
      } finally {
        setIsSubmitting(false);
      }
    };

    const yearMonth = formData.date.slice(0, 7);
    const isPayrollCategory = PAYROLL_RELATED_CATEGORIES.has(formData.category);
    const hasSettlement =
      isPayrollCategory && getTeacherPayrollSettlements().some((s) => s.yearMonth === yearMonth);
    const hasPayrollExpense =
      isPayrollCategory &&
      expenses.some(
        (exp) =>
          exp.id !== editingRow?.id &&
          exp.settlementKind === 'teacher_payroll' &&
          (exp.settlementYearMonth === yearMonth || exp.date?.startsWith(yearMonth))
      );

    if (hasSettlement || hasPayrollExpense) {
      openConfirmDialog({
        title: '강사 인건비 중복 가능',
        message: `${yearMonth}에 강사 정산(또는 정산 지출)이 있습니다. 수동 인건비 지출을 추가하면 손익이 이중 계상될 수 있습니다. 계속할까요?`,
        confirmText: '그래도 등록',
        cancelText: '취소',
        onConfirm: persistExpense,
      });
      return;
    }

    persistExpense();
  };

  useEscapeKey(() => setIsModalOpen(false), isModalOpen);

  if (!isOwner) {
    return <FinanceAccessDenied title="장부 열람 권한 제한" />;
  }

  const modalCategories = modalKind === 'income' ? incomeCategories : expenseCategories;

  const columns: StandardColumn<LedgerRow>[] = [
    {
      key: 'date',
      header: '일자',
      width: '105px',
      className: 'font-mono text-xs font-semibold text-slate-600 whitespace-nowrap',
      render: (row) => row.date,
    },
    {
      key: 'kind',
      header: '구분',
      width: '68px',
      render: (row) =>
        row.kind === 'income' ? (
          <StatusBadge status="success" size="sm">수입</StatusBadge>
        ) : (
          <StatusBadge status="danger" size="sm">지출</StatusBadge>
        ),
    },
    {
      key: 'category',
      header: '분류',
      width: '110px',
      render: (row) => (
        <StatusBadge status="neutral" size="sm" className="whitespace-nowrap">
          {row.categoryLabel}
        </StatusBadge>
      ),
    },
    {
      key: 'description',
      header: '적요',
      render: (row) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-slate-900 truncate">{row.description}</span>
            {row.linkedBadge && (
              <StatusBadge status="info" size="sm" className="shrink-0">
                {row.linkedBadge}
              </StatusBadge>
            )}
          </div>
          {row.memo && <p className="text-[11px] text-slate-400 truncate mt-0.5">{row.memo}</p>}
        </div>
      ),
    },
    {
      key: 'counterparty',
      header: '거래처 · 수단',
      width: '150px',
      className: 'text-slate-600 text-xs whitespace-nowrap',
      render: (row) => (
        <span>
          {row.counterparty || '-'}
          <span className="text-slate-400 text-[11px] ml-1">
            · {getPaymentMethodLabel(row.paymentMethod)}
          </span>
        </span>
      ),
    },
    {
      key: 'amount',
      header: '금액',
      align: 'right',
      width: '125px',
      className: 'tabular-nums font-bold whitespace-nowrap',
      render: (row) => (
        <span className={row.kind === 'income' ? 'text-emerald-600' : 'text-rose-600'}>
          {row.kind === 'income' ? '+' : '-'}
          {formatCurrency(row.amount)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '관리',
      align: 'right',
      width: '88px',
      render: (row) => (
        <div
          className="flex items-center justify-end gap-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-md"
            disabled={isMonthLocked || row.isLinkedEditLocked}
            title={
              isMonthLocked
                ? '마감된 월은 수정할 수 없습니다'
                : row.isLinkedEditLocked
                  ? '수납 화면에서 수정하세요'
                  : '수정'
            }
            onClick={() => handleOpenEdit(row)}
            className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg disabled:opacity-35"
            aria-label="수정"
          >
            <Edit className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-md"
            disabled={isMonthLocked}
            title={isMonthLocked ? '마감된 월은 삭제할 수 없습니다' : '삭제'}
            onClick={() => handleDelete(row)}
            className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-35"
            aria-label="삭제"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className={embedded ? 'max-w-6xl mx-auto w-full space-y-3 pb-2' : 'max-w-6xl mx-auto w-full space-y-3 pb-4'}>
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Receipt className="w-5 h-5 text-blue-500" />
              수입·지출 장부
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              수입과 지출 내역을 한 테이블에서 등록·수정·조회합니다.
            </p>
          </div>
        </div>
      )}

      {/* 1줄 컴팩트 요약 스트립 */}
      <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs tabular-nums">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">{selectedMonth} 수입</span>
            <strong className="text-emerald-600 font-bold text-sm">
              +{formatCurrency(monthSummary.totalIncome)}
            </strong>
          </div>
          <span className="text-slate-200 hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">지출</span>
            <strong className="text-rose-600 font-bold text-sm">
              -{formatCurrency(monthSummary.totalExpense)}
            </strong>
          </div>
          <span className="text-slate-200 hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">순수익</span>
            <strong
              className={`font-extrabold text-sm ${
                monthSummary.netProfit >= 0 ? 'text-slate-900' : 'text-rose-600'
              }`}
            >
              {formatCurrency(monthSummary.netProfit)}
            </strong>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400 font-medium">
            전체 {monthSummary.totalCount}건 · 검색결과 {filteredRows.length}건
          </span>
          {orgId && (
            <div className="flex items-center gap-1.5">
              {isMonthLocked ? (
                <StatusBadge status="info" size="sm">
                  {selectedMonth} 마감 완료
                </StatusBadge>
              ) : (
                <StatusBadge status="neutral" size="sm">
                  작성 중
                </StatusBadge>
              )}
              <Button
                type="button"
                variant={isMonthLocked ? 'outline' : 'secondary'}
                size="sm"
                disabled={isClosingBusy}
                isLoading={isClosingBusy}
                onClick={() => {
                  if (!orgId || isClosingBusy) return;
                  if (isMonthLocked) {
                    openConfirmDialog({
                      title: `${selectedMonth} 월 마감 해제`,
                      message: '마감을 해제하면 해당 월의 수입·지출 내역을 다시 수정·삭제할 수 있습니다. 계속할까요?',
                      confirmText: '마감 해제',
                      cancelText: '취소',
                      onConfirm: async () => {
                        setIsClosingBusy(true);
                        try {
                          await reopenMonthlyLedger({
                            organizationId: orgId,
                            closingMonth: selectedMonth,
                          });
                          await queryClient.invalidateQueries({ queryKey: closingQueryKey });
                          showToast(`${selectedMonth} 월 장부 마감이 해제되었습니다.`, 'info');
                        } catch (err) {
                          showToast.error(err, '마감 해제에 실패했습니다.');
                        } finally {
                          setIsClosingBusy(false);
                        }
                      },
                    });
                    return;
                  }
                  openConfirmDialog({
                    title: `${selectedMonth} 월 장부 마감 확정`,
                    message: `수입 ${formatCurrency(monthSummary.totalIncome)} · 지출 ${formatCurrency(monthSummary.totalExpense)} · 순수익 ${formatCurrency(monthSummary.netProfit)} 기준으로 마감 잠금합니다. 마감 후에는 해당 월 내역이 보호됩니다.`,
                    confirmText: '월 마감 확정',
                    cancelText: '취소',
                    onConfirm: async () => {
                      setIsClosingBusy(true);
                      try {
                        await closeMonthlyLedger({
                          organizationId: orgId,
                          closingMonth: selectedMonth,
                          totalIncome: monthSummary.totalIncome,
                          totalExpense: monthSummary.totalExpense,
                        });
                        await queryClient.invalidateQueries({ queryKey: closingQueryKey });
                        showToast(`${selectedMonth} 월 장부가 마감 잠금되었습니다.`, 'success');
                      } catch (err) {
                        showToast.error(err, '월 장부 마감에 실패했습니다.');
                      } finally {
                        setIsClosingBusy(false);
                      }
                    },
                  });
                }}
                leftIcon={isMonthLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                className="rounded-lg text-[11px] font-bold"
              >
                {isMonthLocked ? '마감 해제' : '월 마감 확정'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {isClosingError && (
        <AlertBanner variant="error">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>월별 마감 상태를 확인하지 못했습니다.</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetchClosing()}>
              다시 확인
            </Button>
          </div>
        </AlertBanner>
      )}

      {isMonthLocked && (
        <AlertBanner variant="info">
          <strong>{selectedMonth}</strong> 월 장부가 마감 잠금되어 수입·지출 등록 및 수정·삭제가 보호됩니다. 변경이 필요하면 상단「마감 해제」를 눌러 주세요.
        </AlertBanner>
      )}

      {/* 1줄 통합 필터 & CRUD 액션 툴바 */}
      <div className="bg-white p-2.5 sm:px-3.5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <FilterTabs
            active={kindFilter}
            onChange={(next) => {
              setKindFilter(next as LedgerKindFilter);
              setCurrentPage(1);
            }}
            tabs={[
              { id: 'all', label: '전체', count: monthRows.length },
              {
                id: 'income',
                label: '수입',
                count: monthRows.filter((r) => r.kind === 'income').length,
              },
              {
                id: 'expense',
                label: '지출',
                count: monthRows.filter((r) => r.kind === 'expense').length,
              },
            ]}
          />

          <div className="w-32 shrink-0">
            <Select
              selectSize="sm"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="조회 월 선택"
              className="font-bold"
            >
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="relative flex-1 min-w-[170px] sm:w-52 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="적요, 거래처, 메모 검색..."
              className="pl-8 h-9 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isMonthLocked}
            onClick={() => handleOpenCreate('income')}
            className="gap-1 rounded-lg font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            수입 등록
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isMonthLocked}
            onClick={() => handleOpenCreate('expense')}
            className="gap-1 rounded-lg font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            지출 등록
          </Button>
        </div>
      </div>

      {/* 고밀도 통합 테이블 + 페이지네이션 */}
      <StandardDataTable
        data={pagedRows}
        columns={columns}
        keyExtractor={(row) => row.uid}
        density="compact"
        onRowClick={(row) => {
          if (!row.isLinkedEditLocked) handleOpenEdit(row);
        }}
        pagination={{
          currentPage: safePage,
          totalItems: filteredRows.length,
          pageSize,
          pageSizeOptions: [15, 30, 50],
          onPageChange: setCurrentPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setCurrentPage(1);
          },
        }}
        emptyState={
          <EmptyState
            icon={<Receipt className="w-8 h-8 text-slate-300" />}
            title="등록된 장부 내역이 없습니다"
            description={
              searchQuery.trim() || kindFilter !== 'all'
                ? '검색 또는 필터 조건에 일치하는 수입·지출 내역이 없습니다.'
                : `${selectedMonth} 월에 기록된 수입·지출 내역이 없습니다.`
            }
            action={
              isMonthLocked
                ? undefined
                : {
                    label: '신규 수입 등록',
                    onClick: () => handleOpenCreate('income'),
                  }
            }
            className="border-dashed"
          />
        }
        renderMobileCard={(row) => (
          <div
            onClick={() => {
              if (!isMonthLocked && !row.isLinkedEditLocked) handleOpenEdit(row);
            }}
            className="bg-white rounded-xl border border-slate-200/90 p-3 space-y-1.5 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono text-[11px] font-semibold text-slate-500">{row.date}</span>
                <StatusBadge status={row.kind === 'income' ? 'success' : 'danger'} size="sm">
                  {row.kind === 'income' ? '수입' : '지출'}
                </StatusBadge>
                <StatusBadge status="neutral" size="sm" className="truncate">
                  {row.categoryLabel}
                </StatusBadge>
              </div>
              <span
                className={`text-sm font-extrabold tabular-nums shrink-0 ${
                  row.kind === 'income' ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {row.kind === 'income' ? '+' : '-'}
                {formatCurrency(row.amount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{row.description}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  {row.counterparty || '-'} · {getPaymentMethodLabel(row.paymentMethod)}
                  {row.linkedBadge ? ` · ${row.linkedBadge}` : ''}
                </p>
              </div>
              <div
                className="flex items-center gap-1 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-md"
                  disabled={isMonthLocked || row.isLinkedEditLocked}
                  onClick={() => handleOpenEdit(row)}
                  aria-label="수정"
                >
                  <Edit className="w-3.5 h-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-md"
                  disabled={isMonthLocked}
                  onClick={() => handleDelete(row)}
                  className="text-rose-500 hover:bg-rose-50"
                  aria-label="삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      />

      {/* 통합 수입·지출 등록/수정 모달 */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editingRow
            ? modalKind === 'income'
              ? '수입 내역 수정'
              : '지출 내역 수정'
            : modalKind === 'income'
              ? '신규 수입 등록'
              : '신규 지출 등록'
        }
        maxWidth="lg"
        intent="form"
      >
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {!editingRow && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={modalKind === 'income' ? 'primary' : 'secondary'}
                onClick={() => handleModalKindChange('income')}
                className="rounded-xl font-bold"
              >
                수입
              </Button>
              <Button
                type="button"
                variant={modalKind === 'expense' ? 'primary' : 'secondary'}
                onClick={() => handleModalKindChange('expense')}
                className="rounded-xl font-bold"
              >
                지출
              </Button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {modalKind === 'income' ? '수입 일자 *' : '지출 일자 *'}
              </label>
              <Input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">항목 분류 *</label>
              <Select
                selectSize="sm"
                value={formData.category}
                onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
              >
                {modalCategories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">금액 *</label>
              <CurrencyInput
                value={formData.amount}
                onChange={(val) => setFormData((prev) => ({ ...prev, amount: val }))}
                placeholder="금액 입력"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">결제 수단</label>
              <Select
                selectSize="sm"
                value={formData.paymentMethod}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    paymentMethod: e.target.value as PaymentMethod,
                  }))
                }
              >
                <option value="card">카드</option>
                <option value="transfer">계좌이체</option>
                <option value="cash">현금</option>
                <option value="other">기타</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">적요 *</label>
            <Input
              type="text"
              required
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              placeholder={
                modalKind === 'income'
                  ? '예: 특강 수강료, 공간 대여 등'
                  : '예: 12월 임대료, 장비 유지비, 사무용품'
              }
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {modalKind === 'income' ? '입금처 (선택)' : '결제처 / 수령인 (선택)'}
            </label>
            <Input
              type="text"
              value={formData.counterparty}
              onChange={(e) => setFormData((prev) => ({ ...prev, counterparty: e.target.value }))}
              placeholder={modalKind === 'income' ? '예: 김민수 회원' : '예: ○○거래처, 건물주'}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">메모 (선택)</label>
            <Input
              type="text"
              value={formData.memo}
              onChange={(e) => setFormData((prev) => ({ ...prev, memo: e.target.value }))}
              placeholder="상세 비고 사항"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
              className="rounded-xl"
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              isLoading={isSubmitting}
              className="rounded-xl gap-1.5"
            >
              <Save className="w-4 h-4" />
              {editingRow ? '수정 저장' : modalKind === 'income' ? '수입 등록' : '지출 등록'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
