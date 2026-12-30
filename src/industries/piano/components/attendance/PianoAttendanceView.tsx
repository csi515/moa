import { type FC, Suspense, lazy, useMemo, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Users,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTerminology } from '@/core/terminology';
import {
  Button,
  EmptyState,
  FilterBar,
  PageHeader,
  PageListSkeleton,
  SearchField,
  SegmentedControl,
  StatusBadge,
} from '@/shared/components';
const CombinedPaymentModal = lazy(() =>
  import('@/capabilities/billing/components/tuition/CombinedPaymentModal').then((m) => ({
    default: m.CombinedPaymentModal,
  }))
);
const TodayLessonView = lazy(() =>
  import('../lessons/TodayLessonView').then((m) => ({
    default: m.TodayLessonView,
  }))
);
const LessonRecordsView = lazy(() =>
  import('../lessons/LessonRecordsView').then((m) => ({
    default: m.LessonRecordsView,
  }))
);
import { TuitionService } from '@/capabilities/billing/finance';
import { AbsentReasonModal } from './AbsentReasonModal';
import { cn } from '@/shared/lib/utils';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { PianoAttendanceTimelineGroup } from './PianoAttendanceTimelineGroup';
import { usePianoAttendanceView } from './usePianoAttendanceView';
import {
  groupAttendanceRowsByTime,
  shiftDateIso,
  todayIsoLocal,
  type StatusFilter,
} from './pianoAttendanceHelpers';
import {
  resolveAttendanceBillingBadge,
  type AttendanceBillingBadgeInfo,
} from './pianoAttendanceBillingHelpers';

type BatchCheckInStudent = Parameters<ReturnType<typeof usePianoAttendanceView>['handleSetStatus']>[0];

type StatChip = {
  value: StatusFilter;
  label: string;
  count: number;
  activeClass: string;
};

type AttendanceHubSegment = 'day' | 'today' | 'history';

const ATTENDANCE_HUB_OPTIONS: { value: AttendanceHubSegment; label: string }[] = [
  { value: 'day', label: '일일 출결' },
  { value: 'today', label: '오늘 수업·일지' },
  { value: 'history', label: '수업 기록' },
];

/**
 * 피아노 출결 · 수업 허브 — 일일 출결(회차권 차감·수납 연동)과 오늘 수업 일지·기록을 한 허브에서 전환합니다.
 */
export const PianoAttendanceView: FC = () => {
  const { activeTab, setActiveTab, showToast } = useApp();
  const [hubSegment, setHubSegment] = useState<AttendanceHubSegment>(() =>
    activeTab === 'lessons' ? 'today' : 'day'
  );
  const { t, tJosa } = useTerminology();
  const customerWord = t('customer.singular', '원생');
  const customerSubject = tJosa('customer.singular', '이/가', '원생이');
  const customerObject = tJosa('customer.singular', '을/를', '원생을');

  const {
    selectedDate,
    setSelectedDate,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    absentTarget,
    setAbsentTarget,
    pinCheckInIds,
    activeStudentCount,
    expectedCount,
    rosterCount,
    rows,
    stats,
    isToday,
    handleSetStatus,
    handleAbsentConfirm,
    openStudent,
  } = usePianoAttendanceView();

  // 수납 모달 상태 & 갱신 키
  const [paymentTargetStudent, setPaymentTargetStudent] = useState<BatchCheckInStudent | null>(null);
  const [paymentRefreshKey, setPaymentRefreshKey] = useState(0);

  // 일괄 등원 처리 중 락 (더블 클릭 방지)
  const [isBatchCheckingIn, setIsBatchCheckingIn] = useState(false);

  const statChips: StatChip[] = [
    {
      value: 'ALL',
      label: isToday ? '오늘 예정' : '예정',
      count: stats.expected,
      activeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    {
      value: 'unchecked',
      label: '미등원',
      count: stats.unchecked,
      activeClass: 'bg-slate-700 text-white border-slate-700',
    },
    {
      value: 'present',
      label: '등원',
      count: stats.present,
      activeClass: 'bg-emerald-600 text-white border-emerald-600',
    },
    {
      value: 'late',
      label: '지각',
      count: stats.late,
      activeClass: 'bg-amber-500 text-white border-amber-500',
    },
    {
      value: 'absent',
      label: '결석',
      count: stats.absent,
      activeClass: 'bg-rose-600 text-white border-rose-600',
    },
  ];

  // 학생별 수강료 결제일 및 미납 상태 뱃지 매핑
  const billingBadgeMap = useMemo(() => {
    const map = new Map<string, AttendanceBillingBadgeInfo | null>();
    for (const row of rows) {
      try {
        const summary = TuitionService.getStudentBillingSummary(row.student.id);
        const badge = resolveAttendanceBillingBadge(row.student, selectedDate, summary);
        map.set(row.student.id, badge);
      } catch {
        map.set(row.student.id, null);
      }
    }
    return map;
  }, [rows, selectedDate, paymentRefreshKey]);

  // 당일 수납 요약 집계
  const billingSummaryStats = useMemo(() => {
    let overdueCount = 0;
    let dueTodayCount = 0;
    for (const badge of billingBadgeMap.values()) {
      if (!badge) continue;
      if (badge.type === 'overdue') overdueCount += 1;
      if (badge.type === 'due_today') dueTodayCount += 1;
    }
    return { overdueCount, dueTodayCount };
  }, [billingBadgeMap]);

  // 시간대별 타임라인 그룹화
  const timelineGroups = useMemo(() => {
    return groupAttendanceRowsByTime(rows, { isToday });
  }, [rows, isToday]);

  // 시간대 미등원 학생 일괄 등원 처리 (이중 클릭 방지 락 적용)
  const handleBatchCheckIn = async (students: BatchCheckInStudent[]) => {
    if (isBatchCheckingIn || students.length === 0) return;
    setIsBatchCheckingIn(true);
    try {
      let successCount = 0;
      let failCount = 0;
      for (const st of students) {
        const ok = await handleSetStatus(st, 'present');
        if (ok) successCount += 1;
        else failCount += 1;
      }
      if (failCount === 0) {
        showToast(`${successCount}명의 ${customerWord} 등원 처리가 완료되었습니다.`, 'success');
      } else if (successCount > 0) {
        showToast(`${successCount}명 등원 완료, ${failCount}명은 처리에 실패했습니다.`, 'warning');
      } else {
        showToast('등원 처리에 실패했습니다.', 'error');
      }
    } catch {
      showToast('일괄 등원 처리 중 오류가 발생했습니다.', 'error');
    } finally {
      setIsBatchCheckingIn(false);
    }
  };

  const hubMeta =
    hubSegment === 'today'
      ? {
          title: '오늘 수업 · 일지',
          description: '출석 체크와 오늘 레슨 피드백·보강권 발급·임시 시간 이동을 처리합니다',
        }
      : hubSegment === 'history'
        ? {
            title: '수업 기록',
            description: `${customerWord}별 누적 레슨 일지와 진도 기록을 조회·편집합니다`,
          }
        : {
            title: '출결',
            description: `오늘 출결 현황(회차권 자동 차감 포함) 및 ${customerWord}별 등하원 기록을 관리합니다`,
          };

  return (
    <div className={cn(DESKTOP_CONTAINERS.wide, 'space-y-3.5 sm:space-y-4 pb-6')}>
      <PageHeader
        density="compact"
        icon={<CheckSquare className="w-6 h-6 text-slate-800" />}
        title={hubMeta.title}
        description={hubMeta.description}
        actions={
          <SegmentedControl
            value={hubSegment}
            options={ATTENDANCE_HUB_OPTIONS}
            onChange={(next) => setHubSegment(next as AttendanceHubSegment)}
            aria-label="출결 및 수업 보기 전환"
            fullWidth
            className="w-full sm:w-auto min-w-[280px]"
          />
        }
      />

      {hubSegment === 'today' ? (
        <Suspense fallback={<PageListSkeleton rows={4} message="오늘 수업 화면 로딩" />}>
          <TodayLessonView embedded />
        </Suspense>
      ) : hubSegment === 'history' ? (
        <Suspense fallback={<PageListSkeleton rows={4} message="수업 기록 로딩" />}>
          <LessonRecordsView embedded />
        </Suspense>
      ) : (
        <>

      {/* 요약 = 필터 (모바일 스와이프 칩 / 태블릿 이상 5열 그리드) */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 pb-0.5">
        {statChips.map((chip) => {
          const active = statusFilter === chip.value;
          return (
            <button
              key={chip.value}
              type="button"
              onClick={() => setStatusFilter(chip.value)}
              className={`min-w-[68px] sm:min-w-0 flex-1 min-h-[52px] rounded-xl border px-2 sm:px-1 py-1.5 sm:py-2 text-center transition-colors shrink-0 ${
                active
                  ? chip.activeClass
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span
                className={`block text-[11px] font-bold whitespace-nowrap ${
                  active ? 'text-white/90' : 'text-slate-500'
                }`}
              >
                {chip.label}
              </span>
              <span className="block text-base sm:text-lg font-black tabular-nums mt-0.5">
                {chip.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 수납 안내 요약 배너 (오늘 결제일 또는 미납 원생 존재 시) */}
      {(billingSummaryStats.overdueCount > 0 || billingSummaryStats.dueTodayCount > 0) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs shadow-2xs">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-bold text-amber-950">
              오늘 출결 대상 중 수강료 수납 안내 {customerWord}이(가) 있습니다. ({customerWord} 이름 옆 뱃지 클릭 시 즉시 수납)
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-bold self-end sm:self-auto">
            {billingSummaryStats.dueTodayCount > 0 && (
              <StatusBadge status="warning" size="sm" className="tabular-nums">
                오늘 결제 <span className="tabular-nums font-black">{billingSummaryStats.dueTodayCount}</span>명
              </StatusBadge>
            )}
            {billingSummaryStats.overdueCount > 0 && (
              <StatusBadge status="danger" size="sm" className="tabular-nums">
                미납 <span className="tabular-nums font-black">{billingSummaryStats.overdueCount}</span>명
              </StatusBadge>
            )}
          </div>
        </div>
      )}

      {/* 날짜 네비게이션 및 검색 바 */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <FilterBar className="border-0 shadow-none rounded-none flex-col sm:flex-row gap-2 sm:gap-3 p-3 sm:p-4">
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDateIso(d, -1))}
              className="p-2 min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center shrink-0 transition-colors"
              aria-label="이전 날짜"
            >
              <ChevronLeft className="w-4 h-4 text-slate-600" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="flex-1 sm:flex-none min-w-0 px-3 py-2 min-h-[44px] text-sm font-bold border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDateIso(d, 1))}
              className="p-2 min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center shrink-0 transition-colors"
              aria-label="다음 날짜"
            >
              <ChevronRight className="w-4 h-4 text-slate-600" />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayIsoLocal())}
                className="px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold text-slate-800 border border-slate-200 bg-slate-50 hover:bg-slate-100 shrink-0 transition-colors"
              >
                오늘
              </button>
            )}
          </div>
          <SearchField
            value={searchQuery}
            onChange={setSearchQuery}
            debounceMs={200}
            placeholder={`${customerWord} 이름 검색`}
            className="w-full sm:flex-1 sm:max-w-xs"
          />
        </FilterBar>
      </div>

      {/* 학생 목록 영역 — 시간대별 타임라인 그룹 */}
      {rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <EmptyState
            icon={<Users className="w-10 h-10 text-slate-400" />}
            title={
              activeStudentCount === 0
                ? `아직 등록된 ${customerSubject} 없습니다`
                : expectedCount === 0 && rosterCount === 0
                  ? `이 날 예정된 ${customerSubject} 없습니다`
                  : `조건에 맞는 ${customerSubject} 없습니다`
            }
            description={
              activeStudentCount === 0
                ? `${customerObject} 등록하고 시간표에 배치하면 출결 목록에 자동으로 나타납니다.`
                : expectedCount === 0 && rosterCount === 0
                  ? `일정(시간표)에서 ${customerObject} 배치하면 출결 목록에 나타납니다.`
                  : statusFilter !== 'ALL'
                    ? '다른 상태 칩을 눌러 보세요.'
                    : '검색어를 바꿔 보세요.'
            }
            action={
              expectedCount === 0 && rosterCount === 0 ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {activeStudentCount === 0 && (
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      onClick={() => setActiveTab('students')}
                      leftIcon={<Users className="w-4 h-4" />}
                    >
                      {customerWord} 등록하러 가기
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant={activeStudentCount === 0 ? 'secondary' : 'primary'}
                    size="md"
                    onClick={() => setActiveTab('timetable')}
                    leftIcon={<Calendar className="w-4 h-4" />}
                  >
                    시간표로 이동
                  </Button>
                </div>
              ) : undefined
            }
            className="border-0 shadow-none rounded-none py-12"
          />
        </div>
      ) : (
        <div className="space-y-3.5">
          {timelineGroups.map((group) => (
            <PianoAttendanceTimelineGroup
              key={group.timeKey}
              group={group}
              pinCheckInIds={pinCheckInIds}
              billingBadgeMap={billingBadgeMap}
              isBatchCheckingIn={isBatchCheckingIn}
              onOpenStudent={openStudent}
              onOpenPayment={(student) => setPaymentTargetStudent(student)}
              onSetStatus={handleSetStatus}
              onBatchCheckIn={handleBatchCheckIn}
            />
          ))}
        </div>
      )}

      {/* 결석 사유 모달 */}
      <AbsentReasonModal
        isOpen={!!absentTarget}
        student={absentTarget}
        onClose={() => setAbsentTarget(null)}
        onConfirm={handleAbsentConfirm}
      />

      {/* 출결 화면 직결 1클릭 수강료 수납 모달 */}
      {paymentTargetStudent && (
        <Suspense fallback={null}>
          <CombinedPaymentModal
            student={{
              id: paymentTargetStudent.id,
              name: paymentTargetStudent.name,
            }}
            onSuccess={() => {
              const studentName = paymentTargetStudent.name;
              setPaymentTargetStudent(null);
              setPaymentRefreshKey((k) => k + 1);
              showToast(`${studentName} ${customerWord}의 수강료 수납 처리가 완료되었습니다.`, 'success');
            }}
            onClose={() => setPaymentTargetStudent(null)}
          />
        </Suspense>
      )}
        </>
      )}
    </div>
  );
};
