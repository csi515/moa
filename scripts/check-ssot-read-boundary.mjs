/**
 * Moa-v2 SSOT Read Boundary Guard (check-ssot-read-boundary.mjs)
 *
 * 운영 데이터 Read 경로가 Supabase(DB) 단일 원천을 우회해
 * `StorageService.get*` 또는 `localStorage.getItem`을 신규 추가/증가시키는 것을 차단합니다.
 *
 * 실행:
 *   node scripts/check-ssot-read-boundary.mjs
 *   node scripts/check-ssot-read-boundary.mjs --self-test
 *   node scripts/check-ssot-read-boundary.mjs --print-baseline
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const TARGET_ROOTS = [
  'src/core',
  'src/capabilities',
  'src/modules',
  'src/industries',
  'src/app',
  'src/pages',
];
const LOCAL_READ_PATTERN = /\b(StorageService\.get[A-Za-z0-9_]*|localStorage\.getItem)\b/g;

/**
 * 레거시 로컬 Read 상한선 (Latch Baseline).
 * 새 파일을 추가하거나 기존 파일의 건수를 늘리면 CI가 실패합니다.
 * 이주를 완료한 파일은 수치를 낮추거나 목록에서 제거합니다.
 */
export const SSOT_LEGACY_READ_BASELINE = {
  'src/core/activities/services/activityService.ts': 4,
  'src/core/auth/services/authStorage.ts': 2,
  'src/core/auth/services/signOutCoordinator.ts': 1,
  'src/core/auth/useNavigationPermissions.ts': 2,
  'src/core/customer/CustomerAttendanceView.tsx': 2,
  'src/core/customer/CustomerNoticesView.tsx': 1,
  'src/core/customer/CustomerScheduleView.tsx': 2,
  'src/core/query/useTenantEntities.ts': 8,
  'src/core/query/useTenantExportData.ts': 8,
  'src/core/demo/demoSandboxEngine.ts': 2,
  'src/core/lessons/services/lessonService.ts': 4,
  'src/core/locations/locationService.ts': 1,
  'src/core/notices/hooks/useParentNoticeState.ts': 5,
  'src/core/organizations/components/BillingSettingsView.tsx': 2,
  'src/core/organizations/components/WorkplaceSettingsView.tsx': 2,
  'src/core/organizations/CreateOrganizationWizard.tsx': 1,
  'src/core/organizations/RoleContextSwitcher.tsx': 1,
  'src/core/organizations/services/organizationService.ts': 2,
  'src/core/parent/components/ParentManagementView.tsx': 4,
  'src/core/parent/guardianHelpers.ts': 6,
  'src/core/parent/hooks/useParentAttendanceSessions.ts': 1,
  'src/core/parent/hooks/useParentPortalNotifications.ts': 1,
  'src/core/parent/services/parentAccountService.ts': 1,
  'src/core/public/services/publicOrgService.ts': 2,
  'src/core/push/pushTokenStorage.ts': 1,
  'src/core/schedules/attendancePassAtomic.ts': 2,
  'src/core/schedules/bookingPassAtomic.ts': 1,
  'src/core/schedules/bookScheduleSlotAtomic.ts': 1,
  'src/core/schedules/confirmBookingDeposit.ts': 1,
  'src/core/schedules/makeupScheduleAtomic.ts': 1,
  'src/core/schedules/parentBookingCancel.ts': 1,
  'src/core/search/services/coreRecentStore.ts': 1,
  'src/core/services/scheduleService.ts': 7,
  'src/core/staff/components/TeacherManagementView.tsx': 1,
  'src/core/storage/genericEntityStorage.ts': 1,
  'src/core/students/bulkImport/runStudentBulkImport.ts': 3,
  'src/core/students/services/studentRegistrationService.ts': 5,
  'src/core/students/services/studentService.ts': 5,
  'src/capabilities/billing/components/tuition/CombinedPaymentModal.tsx': 3,
  'src/capabilities/billing/components/tuition/TuitionManagementView.tsx': 1,
  'src/capabilities/billing_invoicing/ui/BillingInvoicingView.tsx': 1,
  'src/capabilities/credit_wallet/infrastructure/creditWalletStorage.ts': 2,
  'src/capabilities/event_contest_hub/ui/eventQuickBoardHelpers.ts': 1,
  'src/capabilities/ledger_simple/ui/LedgerClosingView.tsx': 1,
  'src/capabilities/scheduling/calendar/services/publicHolidayService.ts': 1,
  'src/capabilities/table_order_kds/components/KitchenDisplaySystemView.tsx': 1,
  'src/capabilities/task_pipeline/ui/TaskPipelineKanbanView.tsx': 1,
  'src/capabilities/treatment_chart/ui/TreatmentChartManagementView.tsx': 1,
  'src/modules/parent/hooks/useParentOrganizationClasses.ts': 1,
  'src/modules/parent/views/industryHomeWidgets.tsx': 8,
  'src/modules/parent/views/ParentAssignmentsView.tsx': 1,
  'src/modules/parent/views/ParentAttendanceView.tsx': 2,
  'src/modules/parent/views/ParentCareJournalView.tsx': 1,
  'src/modules/parent/views/ParentEventsView.tsx': 1,
  'src/modules/parent/views/ParentIncidentView.tsx': 1,
  'src/modules/parent/views/ParentMedicationView.tsx': 1,
  'src/modules/parent/views/ParentMoreView.tsx': 1,
  'src/modules/parent/views/ParentPickupListView.tsx': 1,
  'src/modules/parent/views/ParentProgressView.tsx': 4,
  'src/modules/parent/views/ParentReportsView.tsx': 1,
  'src/modules/parent/views/ParentScheduleView.tsx': 1,
  'src/modules/parent/views/ParentShuttleView.tsx': 1,
  'src/modules/parent/views/ParentTuitionView.tsx': 2,
  'src/modules/parent/views/SkinBookingRequestForm.tsx': 2,
  'src/industries/daycare/care/CareIncidentView.tsx': 1,
  'src/industries/daycare/care/CareJournalView.tsx': 1,
  'src/industries/daycare/care/CareRecordsView.tsx': 1,
  'src/industries/daycare/care/ChildLegalRecordsView.tsx': 1,
  'src/industries/daycare/care/dailyClose.ts': 1,
  'src/industries/daycare/care/InspectionBinderView.tsx': 2,
  'src/industries/daycare/care/MedicationRequestView.tsx': 1,
  'src/industries/daycare/care/StaffHealthCertView.tsx': 1,
  'src/industries/daycare/components/dashboard/DaycareDashboardView.tsx': 1,
  'src/industries/piano/components/attendance/pianoAttendanceHelpers.ts': 4,
  'src/industries/piano/components/attendance/usePianoDayAttendanceMaps.ts': 2,
  'src/industries/piano/components/attendance/usePianoExpectedDay.ts': 2,
  'src/industries/piano/components/dashboard/director/DirectorInteractiveOnboardingWizard.tsx': 9,
  'src/industries/piano/components/dashboard/director/useDirectorDashboard.ts': 11,
  'src/industries/piano/components/dashboard/director/useDirectorTodayDashboard.ts': 6,
  'src/industries/piano/components/dashboard/useStaffDashboardData.ts': 3,
  'src/industries/piano/components/education/EducationManagementView.tsx': 7,
  'src/industries/piano/components/lessons/LessonRecordsView.tsx': 2,
  'src/industries/piano/components/lessons/TodayLessonView.tsx': 8,
  'src/industries/piano/components/makeup/MakeupManagementView.tsx': 2,
  'src/industries/piano/components/resources/ResourceManagementView.tsx': 1,
  'src/industries/piano/components/schedule/pianoTimetablePlacement.ts': 3,
  'src/industries/piano/components/schedule/usePianoLessonTimetable.ts': 3,
  'src/industries/piano/components/textbooks/TextbookManagementView.tsx': 9,
  'src/industries/piano/hooks/usePianoOnboardingUi.ts': 1,
  'src/industries/piano/services/lessonCurriculumSync.ts': 3,
  'src/industries/piano/services/lessonHomeworkSync.ts': 2,
  'src/industries/piano/services/pinDayAttendanceSync.ts': 2,
  'src/industries/piano/studentDetailExtension.tsx': 4,
  'src/industries/skin/services/skinRetailCatalogMigrate.ts': 2,
  'src/app/industry/GenericDashboardView.tsx': 1,
  'src/app/industry/genericIndustryNav.tsx': 1,
  'src/app/onboarding/GettingStartedQuestWidget.tsx': 1,
  'src/app/onboarding/questCompletion.ts': 1,
  'src/pages/members/MemberList.tsx': 1,
  'src/pages/settings/DynamicRoleSettingsPage.tsx': 1,
  'src/pages/workspace/WorkspaceResourcesPage.tsx': 1,
};

function walkTsFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      walkTsFiles(fullPath, out);
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.(test|spec)\.(ts|tsx)$/.test(entry)) {
      out.push(fullPath);
    }
  }
  return out;
}

export function countLocalReads(source) {
  const matches = source.match(LOCAL_READ_PATTERN);
  return matches ? matches.length : 0;
}

export function scanSsotLocalReads(baseRoot = root) {
  const counts = {};
  for (const relRoot of TARGET_ROOTS) {
    const absRoot = join(baseRoot, relRoot);
    for (const absFile of walkTsFiles(absRoot)) {
      const relPath = absFile.slice(baseRoot.length + 1).replace(/\\/g, '/');
      const count = countLocalReads(readFileSync(absFile, 'utf8'));
      if (count > 0) {
        counts[relPath] = count;
      }
    }
  }
  return counts;
}

export function validateSsotBaseline(counts, baseline = SSOT_LEGACY_READ_BASELINE) {
  const violations = [];
  for (const [filePath, count] of Object.entries(counts)) {
    const allowed = baseline[filePath] ?? 0;
    if (count > allowed) {
      violations.push({
        filePath,
        count,
        allowed,
        reason: allowed === 0 ? 'new_local_read_file' : 'local_read_count_increased',
      });
    }
  }
  return violations;
}

function runSelfTest() {
  const sample = `
    const a = StorageService.getStudents();
    const b = localStorage.getItem('x');
  `;
  if (countLocalReads(sample) !== 2) {
    throw new Error('self-test failed: expected 2 local reads');
  }
  const probeViolations = validateSsotBaseline(
    { 'src/core/newFeature.ts': 1, 'src/core/services/scheduleService.ts': 99 },
    SSOT_LEGACY_READ_BASELINE
  );
  if (probeViolations.length !== 2) {
    throw new Error('self-test failed: expected 2 violations');
  }
  console.log('check-ssot-read-boundary: self-test ok');
}

const args = new Set(process.argv.slice(2));
if (args.has('--self-test')) {
  runSelfTest();
} else if (args.has('--print-baseline')) {
  console.log(JSON.stringify(scanSsotLocalReads(), null, 2));
} else {
  const counts = scanSsotLocalReads();
  const violations = validateSsotBaseline(counts);
  if (violations.length > 0) {
    console.error('check-ssot-read-boundary: FAILED (SSOT local read regression detected)');
    for (const v of violations) {
      console.error(`  - ${v.filePath}: found ${v.count}, allowed ${v.allowed} (${v.reason})`);
    }
    process.exit(1);
  }
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  console.log(
    `check-ssot-read-boundary: ok (${Object.keys(counts).length} legacy files, ${total} calls within baseline)`
  );
}
