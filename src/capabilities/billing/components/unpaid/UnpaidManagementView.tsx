import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { usePermissions } from '@/core/auth/usePermissions';
import { getCustomerLabel } from '@/core/industry/industryUi';
import { useModuleLabels } from '@/core/labels';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { useStudentNavigation } from '@/hooks/useStudentNavigation';
import { getPrimaryGuardian, studentMatchesGuardianQuery } from '@/core/parent/guardianHelpers';
import { billingStorage } from '@/capabilities/billing/infrastructure/billingStorage';
import type { StudentUnpaidSummary } from '@/capabilities/billing/finance/billingLedgerTypes';
import { StudentService } from '@/core/students';
import type { Student } from '@/types/customer';
import {
  FilterBar,
  FilterTabs,
  PageHeader,
  SearchField,
  StandardDataTable,
  type StandardColumn,
  StatusBadge,
  Button,
  type FilterTabItem,
} from '@/shared/components';
import { formatCurrency, formatPhone } from '@/utils/formatters';
import { cn } from '@/shared/lib/utils';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
const CombinedPaymentModal = lazy(() =>
  import('../tuition/CombinedPaymentModal').then((m) => ({ default: m.CombinedPaymentModal }))
);
import {
  AlertCircle,
  Phone,
} from 'lucide-react';

type UnpaidFilter = 'all' | 'tuition' | 'textbook' | 'overdue';

const FILTER_TABS: FilterTabItem<UnpaidFilter>[] = [
  { id: 'all', label: '전체 미납' },
  { id: 'overdue', label: '연체' },
];

export const UnpaidManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const customerLabel = labels.customer.singular || getCustomerLabel(industry);
  const { openStudent } = useStudentNavigation();
  const refreshKey = useStorageRefresh();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<UnpaidFilter>('all');
  const [payStudent, setPayStudent] = useState<Student | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const stats = billingStorage.getUnifiedUnpaidStats();
  const summaries = billingStorage.getUnifiedUnpaidSummaries();

  const filterTabs = FILTER_TABS.map((tab) =>
    tab.id === 'overdue' ? { ...tab, count: stats.overdueStudents } : tab
  );

  const filtered = useMemo(() => {
    return summaries.filter((s) => {
      if (filterMode === 'overdue' && s.overdueCount === 0) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.studentName.toLowerCase().includes(q) ||
          studentMatchesGuardianQuery(s.studentId, searchQuery)
        );
      }
      return true;
    });
  }, [summaries, filterMode, searchQuery, refreshKey]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const openPayment = (studentId: string) => {
    const st = StudentService.getStudentById(studentId);
    if (st) setPayStudent(st);
  };

  const columns: StandardColumn<StudentUnpaidSummary>[] = useMemo(
    () => [
      {
        key: 'studentName',
        header: `${customerLabel}명`,
        render: (s) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => openStudent(s.studentId, 'tuition')}
            className="min-h-0 h-auto px-0 py-0 font-bold text-slate-900 hover:underline hover:bg-transparent text-left"
          >
            {s.studentName}
          </Button>
        ),
      },
      {
        key: 'parentInfo',
        header: '학부모 / 연락처',
        render: (s) => {
          const primary = getPrimaryGuardian(s.studentId);
          const parentName = s.parentName || primary?.parentName || '-';
          const parentPhone = s.parentPhone || primary?.parentPhone || '';
          return (
            <div>
              <span className="font-medium text-slate-700 block">{parentName}</span>
              <span className="text-[11px] text-slate-400">
                {parentPhone ? formatPhone(parentPhone) : '-'}
              </span>
            </div>
          );
        },
      },
      {
        key: 'tuitionUnpaid',
        header: '수강료 미납',
        align: 'right',
        className: 'font-semibold text-slate-900 tabular-nums',
        render: (s) => formatCurrency(s.tuitionUnpaid),
      },
      {
        key: 'textbookUnpaid',
        header: '교재·추가비 미납',
        align: 'right',
        className: 'font-semibold text-amber-700 tabular-nums',
        render: (s) => (s.textbookUnpaid > 0 ? formatCurrency(s.textbookUnpaid) : '-'),
      },
      {
        key: 'totalUnpaid',
        header: '합계',
        align: 'right',
        className: 'font-extrabold text-slate-900 tabular-nums',
        render: (s) => formatCurrency(s.totalUnpaid),
      },
      {
        key: 'overdue',
        header: '연체',
        align: 'center',
        render: (s) =>
          s.overdueCount > 0 ? (
            <StatusBadge status="danger" size="sm" dot>
              {s.overdueCount}건 · {s.oldestOverdueDays}일
            </StatusBadge>
          ) : (
            <span className="text-slate-400">-</span>
          ),
      },
      {
        key: 'actions',
        header: '액션',
        align: 'right',
        render: (s) => (
          <div className="flex items-center justify-end gap-1.5">
            {s.parentPhone && (
              <a
                href={`tel:${s.parentPhone}`}
                className="lg:hidden inline-flex items-center justify-center p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                title="전화 연결"
              >
                <Phone className="w-3.5 h-3.5" />
              </a>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={() => openPayment(s.studentId)}
            >
              통합 수납
            </Button>
          </div>
        ),
      },
    ],
    [customerLabel, openStudent]
  );

  const renderMobileCard = (s: StudentUnpaidSummary) => (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3.5 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openStudent(s.studentId, 'tuition')}
              className="min-h-0 h-auto px-0 py-0 font-bold text-slate-900 hover:underline hover:bg-transparent text-sm"
            >
              {s.studentName}
            </Button>
            {s.overdueCount > 0 && (
              <StatusBadge status="danger" size="sm" dot>
                연체 {s.overdueCount}건 · {s.oldestOverdueDays}일
              </StatusBadge>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
            {s.parentName} {s.parentPhone ? `· ${formatPhone(s.parentPhone)}` : ''}
          </p>
        </div>
        <div className="text-right shrink-0 tabular-nums">
          <span className="text-[10px] text-slate-400 block">총 미납액</span>
          <span className="text-sm font-extrabold text-slate-900">
            {formatCurrency(s.totalUnpaid)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
        <p className="text-[11px] text-slate-500 tabular-nums truncate">
          {s.tuitionUnpaid > 0 && (
            <span>수강료 <strong className="text-slate-700 font-semibold">{formatCurrency(s.tuitionUnpaid)}</strong></span>
          )}
          {s.tuitionUnpaid > 0 && s.textbookUnpaid > 0 && ' · '}
          {s.textbookUnpaid > 0 && (
            <span>교재·추가비 <strong className="text-slate-700 font-semibold">{formatCurrency(s.textbookUnpaid)}</strong></span>
          )}
        </p>
        <div className="flex items-center gap-1.5 shrink-0">
          {s.parentPhone && (
            <a
              href={`tel:${s.parentPhone}`}
              className="inline-flex items-center justify-center p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              title="전화 연결"
              aria-label="전화 연결"
            >
              <Phone className="w-3.5 h-3.5" />
            </a>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => openPayment(s.studentId)}
          >
            통합 수납
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={cn(embedded ? 'space-y-4 pb-2' : DESKTOP_CONTAINERS.wide, 'space-y-4 pb-4')}>
      {!embedded && (
        <PageHeader
          density="compact"
          icon={<AlertCircle className="w-5 h-5 text-slate-700" />}
          title="미납 통합 관리"
          description="수강료 및 교재비 미납 내역을 합산하여 한 번에 수납 처리합니다."
        />
      )}

      {/* 1줄 컴팩트 요약 스트립 */}
      <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs tabular-nums">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">미납 {customerLabel}</span>
            <strong className="font-bold text-sm text-slate-900">
              {stats.studentCount}명
            </strong>
          </div>
          <span className="text-slate-200 hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">총 미납액</span>
            <strong className="font-bold text-sm text-slate-900">
              {formatCurrency(stats.grandTotal)}
            </strong>
          </div>
          <span className="text-slate-200 hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">수강료</span>
            <strong className="text-slate-800 font-bold text-sm">
              {formatCurrency(stats.tuitionTotal)}
            </strong>
          </div>
          <span className="text-slate-200 hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">교재·추가비</span>
            <strong className="text-slate-800 font-bold text-sm">
              {formatCurrency(stats.textbookTotal)}
            </strong>
          </div>
          <span className="text-slate-200 hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">연체</span>
            <strong className={`font-bold text-sm ${stats.overdueInvoices > 0 ? 'text-rose-600' : 'text-slate-700'}`}>
              {stats.overdueInvoices}건
            </strong>
          </div>
        </div>
        <span className="text-[11px] text-slate-400 font-medium">
          검색결과 {filtered.length}명
        </span>
      </div>

      {/* 필터 툴바 */}
      <FilterBar>
        <FilterTabs
          tabs={filterTabs}
          active={filterMode}
          onChange={(tabId) => {
            setFilterMode(tabId as UnpaidFilter);
            setCurrentPage(1);
          }}
        />
        <div className="w-full sm:w-64">
          <SearchField
            value={searchQuery}
            onChange={(q) => {
              setSearchQuery(q);
              setCurrentPage(1);
            }}
            placeholder={`${customerLabel}명 또는 학부모 연락처`}
          />
        </div>
      </FilterBar>

      {/* 데이터 테이블 */}
      <StandardDataTable
        data={paged}
        columns={columns}
        density="compact"
        keyExtractor={(s) => s.studentId}
        pagination={{
          currentPage: safePage,
          totalItems: filtered.length,
          pageSize,
          pageSizeOptions: [15, 30, 50],
          onPageChange: setCurrentPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setCurrentPage(1);
          },
        }}
        emptyTitle="미납 내역이 없습니다."
        emptyDescription={
          searchQuery
            ? `검색어와 일치하는 미납 ${customerLabel}이(가) 없습니다.`
            : `현재 모든 ${customerLabel}이(가) 정상 완납 상태입니다.`
        }
        renderMobileCard={renderMobileCard}
      />

      {payStudent && (
        <Suspense fallback={null}>
          <CombinedPaymentModal
            student={payStudent}
            onSuccess={() => setPayStudent(null)}
            onClose={() => setPayStudent(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
