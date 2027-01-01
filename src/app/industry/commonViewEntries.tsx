import React, { type ReactNode, Suspense } from 'react';
import { MyAccountView } from '@/core/account';
import { PageListSkeleton } from '@/shared/components/ui';

const LazyFinanceHubView = React.lazy(async () => {
  const mod = await import('@/capabilities/billing/finance');
  return { default: mod.FinanceHubView };
});

const LazyAttendanceManagementView = React.lazy(async () => {
  const mod = await import('@/capabilities/attendance');
  return { default: mod.AttendanceManagementView };
});

/** 동일 허브 화면을 여러 딥링크 탭에 연결 */
export function hubViewAliases(
  render: () => ReactNode,
  tabs: readonly string[]
): Record<string, () => ReactNode> {
  const entries: Record<string, () => ReactNode> = {};
  for (const tab of tabs) entries[tab] = render;
  return entries;
}

/** 재무 허브 — 수입·지출·수납·미납·정산 딥링크 탭도 동일 FinanceHubView */
export const financeViewEntries = hubViewAliases(
  () => (
    <Suspense fallback={<div className="p-6"><PageListSkeleton rows={4} message="재무 관리 로딩" /></div>}>
      <LazyFinanceHubView />
    </Suspense>
  ),
  [
    'finance',
    'income',
    'expenses',
    'tuition',
    'unpaid',
    'payroll',
  ]
) as {
  finance: () => ReactNode;
  income: () => ReactNode;
  expenses: () => ReactNode;
  tuition: () => ReactNode;
  unpaid: () => ReactNode;
  payroll: () => ReactNode;
};

/** 고객 허브 — 목록·보호자·등록요청 딥링크 */
export const customerHubTabs = ['students', 'parents', 'enrollment-requests'] as const;

/** 설정 허브 — 사업장·직원·안내·계정 딥링크 */
export const settingsHubTabs = ['settings', 'teachers', 'notices', 'account'] as const;

/** 출결 관리 — 업종 공통 */
export const attendanceViewEntry = {
  attendance: () => (
    <Suspense fallback={<div className="p-6"><PageListSkeleton rows={4} message="출결 관리 로딩" /></div>}>
      <LazyAttendanceManagementView />
    </Suspense>
  ),
} as const satisfies Record<string, () => ReactNode>;

/** 내 계정 — 모든 역할 공통 */
export const accountViewEntry = {
  account: () => <MyAccountView />,
} as const satisfies Record<string, () => ReactNode>;
