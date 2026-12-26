import { type ReactNode, lazy, Suspense } from 'react';
import { financeViewEntries, hubViewAliases } from '@/core/industry/commonViewEntries';
import { PianoAttendanceView } from './components/attendance/PianoAttendanceView';
import { CustomerHubView } from '@/core/customer';
import { SettingsHubView } from '@/core/organizations/components/SettingsHubView';
import { SettingsSubpageShell } from '@/core/organizations/components/SettingsSubpageShell';
import { StudentListView } from '@/capabilities/roster';
import { PageListSkeleton } from '@/shared/components/ui';
import { DashboardView } from './index';
import { pianoPassConfig } from './config/passConfig';
import { PianoScheduleView } from './components/schedule';
import { getPianoSettingsExtras } from './config/pianoSettingsExtras';
import {
  PIANO_ATTENDANCE_HUB_TABS,
  PIANO_CUSTOMER_HUB_TABS,
  PIANO_SCHEDULE_HUB_TABS,
  PIANO_SETTINGS_HUB_TABS,
} from './config/hubRoutes';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { getIndustryPreset } from '@/app/presets/presetRegistry';

const TeacherManagementView = lazy(() =>
  import('@/core/staff/components/TeacherManagementView').then((m) => ({ default: m.TeacherManagementView }))
);
const ClassManagementView = lazy(() =>
  import('@/capabilities/scheduling').then((m) => ({ default: m.ClassManagementView }))
);
const AvailabilitySettingsView = lazy(() =>
  import('@/capabilities/scheduling/availability').then((m) => ({ default: m.AvailabilitySettingsView }))
);
const PassManagementView = lazy(() =>
  import('@/capabilities/billing/ui/PassManagementView').then((m) => ({ default: m.PassManagementView }))
);
const PianoConsultationHubView = lazy(() =>
  import('./components/consultations').then((m) => ({ default: m.PianoConsultationHubView }))
);
const SongProgressStaffView = lazy(() =>
  import('./components/songProgress').then((m) => ({ default: m.SongProgressStaffView }))
);
const RecitalManagementView = lazy(() =>
  import('./components/recitals/RecitalManagementView').then((m) => ({ default: m.RecitalManagementView }))
);
const TextbookManagementView = lazy(() =>
  import('./components/textbooks/TextbookManagementView').then((m) => ({ default: m.TextbookManagementView }))
);
const PracticeRecordsView = lazy(() =>
  import('./components/practice/PracticeRecordsView').then((m) => ({ default: m.PracticeRecordsView }))
);
const ResourceManagementView = lazy(() =>
  import('./components/resources/ResourceManagementView').then((m) => ({ default: m.ResourceManagementView }))
);
const CurriculumManagementView = lazy(() =>
  import('./components/education/EducationManagementView').then((m) => ({ default: m.CurriculumManagementView }))
);
const AssignmentsManagementView = lazy(() =>
  import('./components/education/EducationManagementView').then((m) => ({ default: m.AssignmentsManagementView }))
);
const AchievementsManagementView = lazy(() =>
  import('./components/education/EducationManagementView').then((m) => ({ default: m.AchievementsManagementView }))
);
const ReportsManagementView = lazy(() =>
  import('./components/education/EducationManagementView').then((m) => ({ default: m.ReportsManagementView }))
);

const RetentionMarketingView = lazy(() =>
  import('@/capabilities/retention_marketing').then((m) => ({
    default: m.RetentionMarketingView,
  }))
);
const VehicleShuttleView = lazy(() =>
  import('@/capabilities/vehicle_shuttle').then((m) => ({
    default: m.VehicleShuttleManagementView,
  }))
);
const PianoFamilyManagementView = lazy(() =>
  import('./components/family/PianoFamilyManagementView').then((m) => ({
    default: m.PianoFamilyManagementView,
  }))
);
const InventoryListView = lazy(() =>
  import('@/industries/retail/components/inventory/InventoryListView').then((m) => ({
    default: m.InventoryListView,
  }))
);

function PianoSettingsHub() {
  const { currentOrganization, activeCapabilities = [], hiddenCapabilities = [] } =
    useOrganization();
  const preset = getIndustryPreset(currentOrganization?.industry_type || 'piano');
  const baseCaps = (preset?.capabilities ?? []) as string[];
  const requiredCaps = new Set<string>((preset?.requiredCapabilities ?? []) as string[]);
  const customAddons = ((currentOrganization?.settings as { custom_addons?: string[] })
    ?.custom_addons ?? []) as string[];
  const hiddenSet = new Set(hiddenCapabilities);
  const enabledCaps = Array.from(
    new Set([...baseCaps, ...activeCapabilities, ...customAddons])
  ).filter((cap) => requiredCaps.has(cap) || !hiddenSet.has(cap));

  return (
    <SettingsHubView
      extras={getPianoSettingsExtras(enabledCaps)}
      workplaceLabel="학원"
      staffLabel="선생님"
    />
  );
}

/** 설정 → 부가 → 상담 가능시간 (tab: bookings — 타업종 예약 탭과 이름만 공유, 피아노 전용 화면) */
const consultationAvailabilitySettings = () => (
  <AvailabilitySettingsView
    title="상담 가능시간"
    defaultSlotTitle="상담"
    defaultSlotMinutes={30}
  />
);

const customerHub = () => (
  <CustomerHubView
    listView={StudentListView}
    showEnrollmentTab={true}
    showParentsTab={false}
  />
);
const scheduleHub = () => <PianoScheduleView />;
const attendanceHub = () => <PianoAttendanceView />;

const lazyCap = (node: ReactNode, label: string) => (
  <Suspense fallback={<div className="p-6"><PageListSkeleton rows={4} message={`${label} 로딩`} /></div>}>
    {node}
  </Suspense>
);

const settingsSubpage = (node: ReactNode, label: string) => (
  <SettingsSubpageShell title={label}>
    {lazyCap(node, label)}
  </SettingsSubpageShell>
);

/**
 * 탭 → 화면. 허브 딥링크 목록은 config/hubRoutes.ts 단일 출처.
 * lessons → 출결: 레거시 딥링크 유지 (기능·URL 탭명 삭제 없음).
 * practice-rooms · seat-rooms · spaces 는 일정 허브의 연습실 세그먼트 하나.
 */
const PIANO_VIEW_MAP: Record<string, () => ReactNode> = {
  dashboard: () => <DashboardView />,
  ...hubViewAliases(customerHub, PIANO_CUSTOMER_HUB_TABS),
  ...hubViewAliases(attendanceHub, PIANO_ATTENDANCE_HUB_TABS),
  ...hubViewAliases(scheduleHub, PIANO_SCHEDULE_HUB_TABS),
  ...financeViewEntries,
  classes: () => lazyCap(<ClassManagementView />, '반 관리'),
  consultations: () => lazyCap(<PianoConsultationHubView />, '상담 관리'),
  teachers: () => lazyCap(<TeacherManagementView />, '선생님 관리'),
  bookings: () => settingsSubpage(consultationAvailabilitySettings(), '상담 가능시간'),
  practice: () => settingsSubpage(<PracticeRecordsView />, '연습 일지'),
  resources: () => settingsSubpage(<ResourceManagementView />, '자료실'),
  textbooks: () => lazyCap(<TextbookManagementView />, '교재 관리'),
  passes: () => settingsSubpage(<PassManagementView config={pianoPassConfig} />, '회차권 관리'),
  recitals: () => settingsSubpage(<RecitalManagementView />, '연주회·콩쿠르'),
  curriculum: () => lazyCap(<CurriculumManagementView />, '커리큘럼'),
  assignments: () => lazyCap(<AssignmentsManagementView />, '과제'),
  achievements: () => lazyCap(<AchievementsManagementView />, '성취도'),
  'song-stamps': () => lazyCap(<SongProgressStaffView />, '완곡 스탬프'),
  reports: () => lazyCap(<ReportsManagementView />, '리포트'),
  retention: () => settingsSubpage(<RetentionMarketingView />, '리텐션·만료 알림'),
  shuttle: () => settingsSubpage(<VehicleShuttleView />, '통학·셔틀'),
  'family-tree': () => settingsSubpage(<PianoFamilyManagementView />, '추천·패밀리'),
  supplies: () => settingsSubpage(<InventoryListView />, '소모품 재고'),
  ...hubViewAliases(() => <PianoSettingsHub />, PIANO_SETTINGS_HUB_TABS),
};

export default PIANO_VIEW_MAP;

export { PianoOverlays as Overlays } from './PianoOverlays';
