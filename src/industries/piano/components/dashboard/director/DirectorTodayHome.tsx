import { Suspense, lazy, useCallback, useMemo, useState, type FC } from 'react';
import { useGetIdentity } from '@refinedev/core';
import { useQueryClient } from '@tanstack/react-query';
import { storageCore } from '@/services/storage/storageApi';
import { formatCurrency, formatKoreanDate } from '@/utils/formatters';
import { usePianoNavigate } from '@/industries/piano/layout/usePianoNavigate';
import { useDirectorTodayDashboard } from './useDirectorTodayDashboard';
import { DirectorTodayScheduleSection } from './DirectorTodayScheduleSection';
import { DirectorTodayUnpaidSection } from './DirectorTodayUnpaidSection';
import { PianoDirector3SecBriefingCard } from './PianoDirector3SecBriefingCard';
const DirectorInteractiveOnboardingWizard = lazy(() =>
  import('./DirectorInteractiveOnboardingWizard').then((m) => ({
    default: m.DirectorInteractiveOnboardingWizard,
  }))
);
import { useApp } from '@/context/AppContext';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { GettingStartedQuestWidget } from '@/app/onboarding/GettingStartedQuestWidget';
import { usePermissions } from '@/core/auth/usePermissions';
import { useUiDensity } from '@/shared/theme/uiDensity';
import type { NavTab } from '@/context/AppContext';
import { todayIsoLocal } from '../../attendance/pianoAttendanceHelpers';
import { Button, DashboardGreetingCard } from '@/shared/components/ui';
/** 원장 홈 — Getting Started → 오늘 일정 → 미납 */
export const DirectorTodayHome: FC = () => {
  const queryClient = useQueryClient();
  const { currentUser } = useApp();
  const { data: identity } = useGetIdentity<{ name?: string; email?: string }>();
  const { currentOrganization } = useOrganization();
  const { isOwner } = usePermissions();
  const navigate = usePianoNavigate();
  const data = useDirectorTodayDashboard();

  const GENERIC_NAMES = new Set(['대표', '원장', '사장', '관리자', '직원', '사업자', '사업주', '사용자']);
  const greetingName =
    (currentUser.name && !GENERIC_NAMES.has(currentUser.name.trim()) ? currentUser.name : undefined) ||
    (identity?.name && !GENERIC_NAMES.has(identity.name.trim()) ? identity.name : undefined) ||
    identity?.email ||
    currentUser.name ||
    '원장';

  const handleQuestNavigate = useCallback(
    (tab: string) => {
      navigate(tab as NavTab);
    },
    [navigate]
  );

  const {
    stats,
    students,
    todayClasses,
    unpaidInvoices,
    unpaidTotal,
    unpaidStudentCount,
    makeupPendingCount,
  } = data;
  const today = todayIsoLocal();

  const isEmpty = stats.activeStudents === 0;
  const [isOnboardingWizardOpen, setIsOnboardingWizardOpen] = useState(false);
  const [uiDensity] = useUiDensity();
  const maxWidthClass = uiDensity === 'comfortable' ? 'max-w-5xl' : 'max-w-6xl';

  return (
    <div className={`space-y-4 sm:space-y-5 pb-4 ${maxWidthClass} mx-auto w-full`} data-testid="director-home">
      <DashboardGreetingCard
        dateText={formatKoreanDate(new Date().toISOString())}
        title={`안녕하세요, ${greetingName}님`}
        summary={
          isEmpty ? (
            '초기 설정 마법사 또는 첫 원생 등록으로 학원 운영을 시작해 보세요.'
          ) : (
            <>
              <span>
                {todayClasses.length > 0 ? (
                  <>
                    오늘 수업 <strong className="font-semibold text-slate-900">{todayClasses.length}개 반</strong>
                  </>
                ) : (
                  '오늘 수업 없음'
                )}
              </span>
              {isOwner && (
                <>
                  <span className="mx-1.5 text-slate-300">·</span>
                  {unpaidStudentCount > 0 ? (
                    <span className="text-amber-700 font-semibold">
                      미납 {unpaidStudentCount}명 ({formatCurrency(unpaidTotal)})
                    </span>
                  ) : (
                    <span className="text-emerald-700 font-medium">미납 없음</span>
                  )}
                </>
              )}
            </>
          )
        }
        actions={
          isEmpty ? (
            <>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => setIsOnboardingWizardOpen(true)}
              >
                초기 설정 마법사 시작
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => navigate('students')}
              >
                원생 직접 등록
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setIsOnboardingWizardOpen(true)}
            >
              학원 설정 마법사
            </Button>
          )
        }
      />

      <PianoDirector3SecBriefingCard
        students={students}
        invoices={isOwner ? unpaidInvoices : []}
        todayIso={today}
        makeupPendingCount={makeupPendingCount}
        onNavigate={navigate}
        showFinance={isOwner}
      />

      {isOwner && (
        <GettingStartedQuestWidget
          onNavigate={handleQuestNavigate}
          organizationId={currentOrganization?.id}
          industryType={currentOrganization?.industry_type || 'piano'}
          customerWord="원생"
          placeWord="학원"
          compactWhenComplete
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-3 lg:gap-[var(--moa-section-gap)]">
        <div className="lg:col-span-2">
          <DirectorTodayScheduleSection
            todayClasses={todayClasses}
            students={students}
            onOpenSchedule={() => navigate('timetable')}
          />
        </div>
        {isOwner ? (
          <div className="lg:col-span-2">
            <DirectorTodayUnpaidSection
              invoices={unpaidInvoices}
              onOpenUnpaid={() => navigate('unpaid')}
            />
          </div>
        ) : null}
      </div>

      {isOnboardingWizardOpen && (
        <Suspense fallback={null}>
          <DirectorInteractiveOnboardingWizard
            isOpen={isOnboardingWizardOpen}
            onClose={() => setIsOnboardingWizardOpen(false)}
            organizationId={currentOrganization?.id}
            onCompleted={() => {
              setIsOnboardingWizardOpen(false);
              queryClient.invalidateQueries();
              storageCore.notify('*');
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
