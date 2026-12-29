import type { NavTab } from '@/context/AppContext';
import type { ReactNode } from 'react';
import { DaycareDashboardView } from './components/dashboard/DaycareDashboardView';
import { StudentListView } from './components/students/StudentListView';
import { CustomerHubView } from '@/core/customer';
import { SettingsHubView } from '@/core/organizations/components/SettingsHubView';
import { ClassManagementView, ClassScheduleHubView } from '@/capabilities/scheduling';
import { ConsultationRecordsView } from '@/capabilities/consultation';
import {
  attendanceViewEntry,
  financeViewEntries,
} from '@/core/industry/commonViewEntries';
import { CareJournalView, CareRecordsView, MedicationRequestView } from './care';
import { DaycareCareHubView } from './components/DaycareCareHubView';

const daycareSettingsHub = () => (
  <SettingsHubView
    workplaceLabel="원"
    staffLabel="교사"
    extras={[{ tab: 'classes' as NavTab, label: '반 관리' }]}
  />
);

const customerHub = () => <CustomerHubView listView={StudentListView} />;

const careHub = () => (
  <DaycareCareHubView
    journalsView={CareJournalView}
    medicationsView={MedicationRequestView}
    recordsView={CareRecordsView}
  />
);

const DAYCARE_VIEW_MAP: Record<string, () => ReactNode> = {
  dashboard: () => <DaycareDashboardView />,
  students: customerHub,
  parents: customerHub,
  classes: () => <ClassManagementView />,
  timetable: () => <ClassScheduleHubView />,
  calendar: () => <ClassScheduleHubView />,
  ...attendanceViewEntry,
  journals: careHub,
  medications: careHub,
  consultations: () => <ConsultationRecordsView />,
  ...financeViewEntries,
  settings: daycareSettingsHub,
  teachers: daycareSettingsHub,
  notices: daycareSettingsHub,
  account: daycareSettingsHub,
};

export default DAYCARE_VIEW_MAP;
