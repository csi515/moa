import type { NavTab } from '@/context/AppContext';
import { lazy, Suspense, type FC, type ReactNode } from 'react';
import { SettingsHubView } from '@/core/organizations/components/SettingsHubView';
import { PageListSkeleton } from '@/shared/components/ui';
import {
  attendanceViewEntry,
  financeViewEntries,
} from '@/app/industry/commonViewEntries';
import { InstructorListView } from './components/instructors/InstructorListView';
import { MemberListView } from './components/members/MemberListView';
import { BookingCalendarView } from '@/capabilities/booking/ui/BookingCalendarView';
import { WorkplaceCalendarView } from '@/capabilities/scheduling/calendar';
import { ServiceManagementView } from '@/capabilities/booking/ui/ServiceManagementView';
import { PassManagementView } from '@/capabilities/billing/ui/PassManagementView';
import { skinPassConfig } from './config/passConfig';
import { SkinDashboardView } from './components/dashboard/SkinDashboardView';
import { SkinCustomerHubView, SkinScheduleHubView } from './components/SkinHubs';
import { SkinRetailView } from './components/retail/SkinRetailView';

const LazyTreatmentChartView = lazy(() =>
  import('@/capabilities/treatment_chart').then((m) => ({
    default: m.TreatmentChartManagementView,
  }))
);
const LazyConsultationHubView = lazy(() =>
  import('@/capabilities/consultation_crm').then((m) => ({
    default: m.ConsultationHubView,
  }))
);
const LazyPackageSplitBillingView = lazy(() =>
  import('@/capabilities/package_split_billing').then((m) => ({
    default: m.PackageSplitBillingManagementView,
  }))
);

const renderLazy = (Comp: FC) => (
  <Suspense fallback={<PageListSkeleton rows={4} />}>
    <Comp />
  </Suspense>
);

const skinSettingsHub = () => (
  <SettingsHubView
    staffView={InstructorListView}
    staffTab={'instructors' as NavTab}
    workplaceLabel="피부관리샵"
    staffLabel="관리사"
  />
);

const customerHub = () => (
  <SkinCustomerHubView
    membersView={MemberListView}
    passesView={() => <PassManagementView config={skinPassConfig} />}
  />
);

const scheduleHub = () => (
  <SkinScheduleHubView bookingsView={BookingCalendarView} servicesView={ServiceManagementView} />
);

const SKIN_VIEW_MAP: Record<string, () => ReactNode> = {
  dashboard: () => <SkinDashboardView />,
  bookings: scheduleHub,
  calendar: () => <WorkplaceCalendarView />,
  services: scheduleHub,
  members: customerHub,
  charts: () => renderLazy(LazyTreatmentChartView),
  consultations: () => renderLazy(LazyConsultationHubView),
  passes: customerHub,
  'package-billing': () => renderLazy(LazyPackageSplitBillingView),
  instructors: skinSettingsHub,
  retail: () => <SkinRetailView />,
  ...attendanceViewEntry,
  ...financeViewEntries,
  settings: skinSettingsHub,
  notices: skinSettingsHub,
  account: skinSettingsHub,
};

export default SKIN_VIEW_MAP;
