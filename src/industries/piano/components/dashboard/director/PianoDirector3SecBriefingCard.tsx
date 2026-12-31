import React, { useMemo } from 'react';
import {
  resolveTodayBirthdayStudents,
  resolveTodayPaymentBriefing,
  buildDailyOneLineSummary,
  type TodayCareAlertBriefing,
  type BriefingStudentLike,
  type BriefingInvoiceLike,
} from './pianoTodayBriefingHelpers';
import { Cake, CalendarClock, CreditCard } from 'lucide-react';
import type { NavTab } from '@/context/AppContext';
import { formatCurrency } from '@/utils/formatters';
import { DailyBriefingCard, type DailyBriefingTile } from '@/shared/components/ui';

export interface PianoDirector3SecBriefingCardProps {
  students: BriefingStudentLike[];
  invoices: BriefingInvoiceLike[];
  todayIso: string;
  makeupPendingCount: number;
  onNavigate: (tab: NavTab) => void;
  /** false면 수납·미납 브리핑 타일 숨김 (사업주 전용) */
  showFinance?: boolean;
}

/**
 * 피아노 원장 일일 운영 현황 브리핑 카드
 * - 공통 DailyBriefingCard(@/shared/components/ui)에 피아노 도메인 지표(생일/수강료)를 주입합니다.
 */
export const PianoDirector3SecBriefingCard: React.FC<PianoDirector3SecBriefingCardProps> = ({
  students,
  invoices,
  todayIso,
  makeupPendingCount,
  onNavigate,
  showFinance = true,
}) => {
  const birthdays = useMemo(
    () => resolveTodayBirthdayStudents(students, todayIso),
    [students, todayIso]
  );

  const payment = useMemo(
    () => resolveTodayPaymentBriefing(students, invoices, todayIso),
    [students, invoices, todayIso]
  );

  const careAlert: TodayCareAlertBriefing = useMemo(
    () => ({
      makeupPendingCount,
      absentCount: 0,
      needsAttentionCount: makeupPendingCount,
    }),
    [makeupPendingCount]
  );

  const oneLineSummary = useMemo(
    () => buildDailyOneLineSummary(birthdays, payment, careAlert),
    [birthdays, payment, careAlert]
  );

  const items = useMemo<DailyBriefingTile[]>(() => {
    const list: DailyBriefingTile[] = [];

    if (birthdays.length > 0) {
      list.push({
        id: 'birthdays',
        label: '오늘 생일 원생',
        icon: <Cake className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.5} />,
        value: (
          <span className="text-slate-900 flex items-center gap-1">
            <span>{birthdays[0].name}</span>
            {birthdays.length > 1 && (
              <span className="text-xs font-normal text-slate-500">
                외 {birthdays.length - 1}명
              </span>
            )}
          </span>
        ),
        caption: '축하 메시지를 전달할 수 있습니다',
        onClick: () => onNavigate('students'),
      });
    }

    if (makeupPendingCount > 0) {
      list.push({
        id: 'makeup-pending',
        label: '보강 대기',
        icon: <CalendarClock className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.5} />,
        value: (
          <>
            {makeupPendingCount}
            <span className="text-xs font-normal text-slate-500 ml-1">건 대기</span>
          </>
        ),
        caption: '보강 일정을 배정할 수 있습니다',
        onClick: () => onNavigate('makeups'),
      });
    }

    if (showFinance) {
      list.push({
        id: 'payment',
        label: '수강료 납부일',
        icon: <CreditCard className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.5} />,
        value: (
          <>
            {payment.todayDueCount}
            <span className="text-xs font-normal text-slate-500 ml-1">명 납부일</span>
          </>
        ),
        caption:
          payment.totalUnpaidCount > 0 ? (
            <span className="text-amber-700 font-semibold tabular-nums">
              미납 {payment.totalUnpaidCount}건 ({formatCurrency(payment.totalUnpaidAmount)})
            </span>
          ) : (
            <span className="text-emerald-700 font-semibold">전체 완납 완료</span>
          ),
        onClick: () => onNavigate('unpaid'),
      });
    }

    return list;
  }, [birthdays, makeupPendingCount, payment, showFinance, onNavigate]);

  return <DailyBriefingCard title="오늘의 운영 현황" summary={oneLineSummary} items={items} />;
};
