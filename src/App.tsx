import React, { lazy, Suspense, useMemo } from "react";
import { MotionConfig } from "motion/react";
import { Refine, Authenticated } from "@refinedev/core";
import routerBindings, {
  CatchAllNavigate,
  NavigateToResource,
  UnsavedChangesNotifier,
} from "@refinedev/react-router";
import { BrowserRouter, Route, Routes, Outlet, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Ticket, Lock } from "lucide-react";

import { InPlaceReAuthModal } from "@/components/auth/InPlaceReAuthModal";
import { GlobalNetworkStatusBar } from "@/core/platform/GlobalNetworkStatusBar";
import { installAuthInterceptor } from "@/providers/authInterceptor";
import { AuthProvider } from "@/core/auth/AuthProvider";
import { OrganizationProvider, useOrganization } from "@/core/organizations/OrganizationProvider";
import { AppProvider } from "@/context/AppContext";
import { SupabaseRoleSync } from "@/SupabaseRoleSync";
import { SupabaseAppGate } from "@/SupabaseAppGate";
import { AppBootstrapGate } from "@/core/application/AppBootstrapGate";
const IndustryAppRouter = lazy(() => import("@/app/industry/IndustryAppRouter").then((m) => ({ default: m.IndustryAppRouter })));
import { provisionIndustryResources } from "@/app/industry/resourceProvisioner";
import { registerOfflineAttendancePendingChecker, registerQueryClientClear } from "@/core/auth/services/signOutCoordinator";
import { setTenantQueryClient } from "@/core/query/tenantQueryKeys";
import { setupStorageToQueryBridge } from "@/core/query/crossCacheBridge";
import { getStoredOrganizationId } from "@/core/organizations/services/organizationService";
import { isProductionEnvMisconfigured } from "@/lib/supabase/client";

registerOfflineAttendancePendingChecker(() =>
  import("@/capabilities/attendance/offline/attendanceOfflineQueue").then((m) =>
    m.hasPendingOfflineAttendance(),
  ),
);

import { authProvider } from "./providers/authProvider";
import { accessControlProvider } from "./providers/accessControlProvider";
import { dataProvider } from "./providers/dataProvider";
import { notificationProvider } from "./providers/notificationProvider";
import { createI18nProvider } from "./providers/i18nProvider";
import { liveProvider } from "./providers/liveProvider";
import { ToastContainer, ConfirmDialog, AppErrorBoundary } from "@/shared/components";
import { LoadingScreen } from "@/shared/components/LoadingScreen";
import { Button } from "@/shared/components/ui";
import { OverlayProvider } from "@/shared/overlay";

import { FinanceRouteGate } from "@/pages/settings/FinanceRouteGate";
import { registerCombinedPaymentModal } from "@/shared/billing/combinedPaymentPort";
import { registerStudentInvoiceDueDateSync } from "@/shared/billing/tuitionDueDatePort";
import { yearMonthLocal } from "@/shared/utils/localDate";
import { stashOAuthCallbackErrorFromLocation } from "@/core/auth/oauthCallbackError";

registerStudentInvoiceDueDateSync((studentId, paymentDay) => {
  void Promise.all([
    import("@/capabilities/billing/infrastructure/billingStorage"),
    import("@/capabilities/billing/components/tuition/tuitionUtils"),
  ]).then(([{ billingStorage }, { defaultDueDateForMonth }]) => {
    const currentYm = yearMonthLocal();
    const invoices = billingStorage.getInvoices();
    const target = invoices.find(
      (inv) =>
        inv.studentId === studentId &&
        inv.yearMonth === currentYm &&
        inv.status === "unpaid" &&
        (inv.paidAmount || 0) <= 0,
    );
    if (!target) return;
    const nextDueDate = defaultDueDateForMonth(currentYm, paymentDay);
    if (target.dueDate === nextDueDate) return;
    billingStorage.saveInvoice({ ...target, dueDate: nextDueDate });
  });
});
const DynamicRoleSettingsPage = lazy(() => import("@/pages/settings/DynamicRoleSettingsPage").then((m) => ({ default: m.DynamicRoleSettingsPage })));
const ConsentSignatureModal = lazy(() => import("@/capabilities/safety_consent/ui/ConsentSignatureModal").then((m) => ({ default: m.ConsentSignatureModal })));
const LazyCombinedPaymentModal = lazy(() =>
  import("@/capabilities/billing/components/tuition/CombinedPaymentModal").then((m) => ({
    default: m.CombinedPaymentModal,
  })),
);
registerCombinedPaymentModal((props) => (
  <Suspense fallback={null}>
    <LazyCombinedPaymentModal {...props} />
  </Suspense>
));

import { Header } from "./components/layout/Header";
import { Layout } from "./components/layout/Layout";
const LoginPage = lazy(() => import("./pages/auth/LoginPage").then((m) => ({ default: m.LoginPage })));
const AuthPage = lazy(() => import("./core/auth/AuthPage").then((m) => ({ default: m.AuthPage })));
import { SuperAdminGuard } from "./pages/admin/SuperAdminGuard";
import { ImpersonationFloatingBanner } from "./components/layout/ImpersonationFloatingBanner";

// 라우트 단위 코드 스플리팅: 초기 번들에서 부가 화면을 분리한다.
const VehicleShuttleManagementView = lazy(() => import("@/capabilities/vehicle_shuttle/components/VehicleShuttleManagementView").then((m) => ({ default: m.VehicleShuttleManagementView })));
const ScheduleCalendarPage = lazy(() => import("@/capabilities/booking/pages/ScheduleCalendarPage").then((m) => ({ default: m.ScheduleCalendarPage })));
const MemberBookingView = lazy(() => import("@/capabilities/booking/pages/MemberBookingView").then((m) => ({ default: m.MemberBookingView })));
const DashboardPage = lazy(() => import("./pages/dashboard").then((m) => ({ default: m.DashboardPage })));
const StudentListPage = lazy(() => import("./pages/students").then((m) => ({ default: m.StudentListPage })));
const StudentCreatePage = lazy(() => import("./pages/students").then((m) => ({ default: m.StudentCreatePage })));
const StudentShowPage = lazy(() => import("./pages/students").then((m) => ({ default: m.StudentShowPage })));
const StudentEditPage = lazy(() => import("./pages/students").then((m) => ({ default: m.StudentEditPage })));
const ClaimTokenPage = lazy(() => import("./pages/customer/ClaimTokenPage").then((m) => ({ default: m.ClaimTokenPage })));
const CustomerSignUpFlow = lazy(() => import("@/core/customer/CustomerSignUpFlow").then((m) => ({ default: m.CustomerSignUpFlow })));
const MyPassView = lazy(() => import("./pages/customer/MyPassView").then((m) => ({ default: m.MyPassView })));
const RolesPage = lazy(() => import("./pages/settings/RolesPage").then((m) => ({ default: m.RolesPage })));
const AcceptStaffInvitePage = lazy(() => import("./pages/invite/AcceptStaffInvitePage").then((m) => ({ default: m.AcceptStaffInvitePage })));
const AcceptInviteLandingPage = lazy(() => import("./pages/invite/AcceptInviteLandingPage").then((m) => ({ default: m.AcceptInviteLandingPage })));
const RecoveryPasswordPage = lazy(() => import("./pages/auth/RecoveryPasswordPage").then((m) => ({ default: m.RecoveryPasswordPage })));

const OrganizationTreePage = lazy(() => import("./pages/organization/OrganizationTreePage").then((m) => ({ default: m.OrganizationTreePage })));
const PassesListPage = lazy(() => import("./pages/passes/list").then((m) => ({ default: m.PassesListPage })));
const LockersGridPage = lazy(() => import("./pages/lockers/grid").then((m) => ({ default: m.LockersGridPage })));
const PublicStoreLandingPage = lazy(() => import("./pages/public/PublicStoreLandingPage").then((m) => ({ default: m.PublicStoreLandingPage })));
const PublicOrgLandingPage = lazy(() => import("./pages/public/PublicOrgLandingPage").then((m) => ({ default: m.PublicOrgLandingPage })));
const WeeklyTimetableView = lazy(() => import("@/capabilities/scheduling").then((m) => ({ default: m.WeeklyTimetableView })));
const TuitionManagementView = lazy(() => import("@/capabilities/billing").then((m) => ({ default: m.TuitionManagementView })));
const SuperAdminTenantsPage = lazy(() => import("./pages/admin/SuperAdminTenantsPage").then((m) => ({ default: m.SuperAdminTenantsPage })));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const LegalPageView = lazy(() => import("@/core/legal").then((m) => ({ default: m.LegalPageView })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

setTenantQueryClient(queryClient);
setupStorageToQueryBridge(queryClient, () => getStoredOrganizationId());

registerQueryClientClear(() => {
  queryClient.clear();
});

const CAPABILITY_ROUTE_PATHS = [
  // 범주 5대 기본 & A~AV 전체 Capability 엔드포인트
  "attendance",
  "bookings",
  "seat-rooms",
  "rentals",
  "maintenance",
  "instructors",
  "shifts",
  "pipelines",
  "billing-invoices",
  "ledger",
  "wallets",
  "consultations",
  "charts",
  "consents",
  "inventory",
  "policies",
  "settings/policies",
  "operations",
  "operations/handover",
  "operations/feedbacks",
  "operations/incidents",
  "handover",
  "feedbacks",
  "incidents",
  "trial-funnel",
  "learning-journal",
  "level-assessment",
  "space-turnaround",
  "supply-restock",
  "makeup-lesson-pass",
  "intake-assessment",
  "daily-care-report",
  "substitute-dispatch",
  "entry-pass-ticket",
  "event-contest-hub",
  "facility-incident-report",
  "facility-incidents",
  "nps-survey-collector",
  "nps-surveys",
  "achievement-quest-badge",
  "achievement-quests",
  "parking-validator",
  "parking-registrations",
  "emergency-broadcast",
  "emergency-broadcasts",
  "digital-guestbook",
  "curriculum",
  "commission-payroll",
  "deposit-escrow",
  "diet-body-log",
  "contracts",
  "equipment-lifecycle",
  "grade-analytics",
  "hygiene-log",
  "staff-call",
  "lost-found",
  "loyalty-stamps",
  "family-tree",
  "package-billing",
  "pickup-orders",
  "recipe-bom",
  "retention",
  "seat-timers",
  "kds",
  "portfolio",
  "shuttle",
  "vendor-ap",
  "turn-queue",
  "work-payroll",
  "work-orders",
  "dispatch",
  "promotions",
  "promotional-deals",
  "turnaround",
  "waitlist",
  "leads",
  // capability 번들 list 경로 (GenericIndustryShell CAPABILITY_LIST_VIEWS로 렌더)
  "patents",
  "patent-inventors",
  "research-projects",
  "research-project-gates",
  "research-project-deliverables",
  "leave-balances",
  "leave-requests",
  "pos-reconciliations",
  "rfid-cards",
  "valet-custody",
  "coatroom-baggage",
  "locker-overrides",
  "sound-broadcasts",
  "certificates",
  "blacklist-guard",
  "supervision-audits",
  "privacy-audits",
  "sublease-contracts",
  "calibration-devices",
  "access-keys",
  "hazardous-waste",
  "consumable-dispenser",
  "utility-meters",
  "staff-onboardings",
  "skills-matrix",
  "whistleblower-grievances",
  "uniform-gear",
  "petty-cash",
  "tax-withholdings",
  "profit-share",
  "warranty-claims",
  "custom-orders",
  "media-assets",
  "art-exhibitions",
  "vip-profiles",
  "study-groups",
  "mentoring-pairs",
  "pl-cashflows",
  "fixed-assets",
  "procurement-3way",
  "fefo-lots",
  "budget-ceilings",
  "audit-trails",
  "vendor-scorecards",
  "hazardous-substances",
  "chemical-usage-logs",
  "electronic-lab-notebooks",
  "lab-notebook-signatures",
  "vehicle-mileage-logs",
  "safety-work-permits",
  "baby-food",
  "baby-food/settlement",
] as const;

const RefineApp: React.FC = () => {
  const { currentOrganization, activeCapabilities, hiddenCapabilities } = useOrganization();
  const industryType = currentOrganization?.industry_type;

  const currentI18nProvider = useMemo(() => {
    return createI18nProvider({
      defaultIndustry: industryType,
      getIndustry: () => industryType,
    });
  }, [industryType]);

  const resources = useMemo(() => {
    const base = provisionIndustryResources({
      industry: industryType,
      i18n: currentI18nProvider,
      activeCapabilities,
      hiddenCapabilities,
    });
    const existingNames = new Set(base.map((r) => r.name));
    const extra: typeof base = [];
    if (!existingNames.has("passes")) {
      extra.push({
        name: "passes",
        list: "/passes",
        meta: {
          label: "이용권/회원권",
          icon: React.createElement(Ticket, { className: "h-4 w-4" }),
        },
      });
    }
    if (!existingNames.has("lockers")) {
      extra.push({
        name: "lockers",
        list: "/lockers",
        meta: {
          label: "사물함/락커",
          icon: React.createElement(Lock, { className: "h-4 w-4" }),
        },
      });
    }
    return [...base, ...extra];
  }, [industryType, currentI18nProvider, activeCapabilities, hiddenCapabilities]);

  return (
    <Refine
      dataProvider={dataProvider}
      authProvider={authProvider}
      accessControlProvider={accessControlProvider}
      notificationProvider={notificationProvider}
      i18nProvider={currentI18nProvider}
      liveProvider={liveProvider}
      routerProvider={routerBindings}
      resources={resources}
      options={{
        syncWithLocation: true,
        warnWhenUnsavedChanges: true,
        liveMode: "auto",
        disableTelemetry: true,
      }}
    >
      <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route
          element={
            <Authenticated
              key="authenticated-routes"
              fallback={<CatchAllNavigate to="/login" />}
            >
              <SupabaseAppGate>
                <Outlet />
              </SupabaseAppGate>
            </Authenticated>
          }
        >
          {/* 사업장 업종 메인 워크스페이스 화면 */}
          

          {/* 최고 관리자(개발자) 전용 테넌트 종합 관제 콘솔 */}
          <Route
            path="/admin/tenants"
            element={
              <AppErrorBoundary><SuperAdminGuard>
                <SuperAdminTenantsPage />
              </SuperAdminGuard></AppErrorBoundary>
            }
          />

          {/* Refine 관리 리소스 레이아웃 */}
          <Route
            element={
              <AppErrorBoundary>
                <div className="flex h-dvh min-h-[100svh] flex-col">
                  <ImpersonationFloatingBanner />
                  <Header />
                  <div className="flex min-h-0 flex-1 flex-col">
                    <Layout>
                      <Suspense fallback={<LoadingScreen message="화면 준비 중" />}>
                        <Outlet />
                      </Suspense>
                    </Layout>
                  </div>
                  {/* 전역 ConfirmDialog/ToastContainer는 RefineApp 루트에서 공통 마운트 */}
                  
                </div>
              </AppErrorBoundary>
            }
          >
                        <Route index element={<IndustryAppRouter />} />
            <Route path="/workspace/settings/roles" element={<DynamicRoleSettingsPage />} />
            <Route path="/workspace/organization" element={<OrganizationTreePage />} />
            <Route path="/workspace" element={<IndustryAppRouter />} />
            <Route path="/workspace/:tab" element={<IndustryAppRouter />} />
            <Route path="/dashboard" element={<Navigate to="/workspace" replace />} />
            {/* Roster / Customers 범용 중립 경로 및 하위 호환 /students 경로 */}
            <Route path="/students" element={<StudentListPage />} />
            <Route path="/students/create" element={<StudentCreatePage />} />
            <Route path="/students/:id" element={<StudentShowPage />} />
            <Route path="/students/:id/edit" element={<StudentEditPage />} />
            <Route path="/customers" element={<StudentListPage />} />
            <Route path="/customers/create" element={<StudentCreatePage />} />
            <Route path="/customers/:id" element={<StudentShowPage />} />
            <Route path="/customers/:id/edit" element={<StudentEditPage />} />
            <Route path="/roster" element={<StudentListPage />} />
            <Route path="/roster/create" element={<StudentCreatePage />} />
            <Route path="/roster/:id" element={<StudentShowPage />} />
            <Route path="/roster/:id/edit" element={<StudentEditPage />} />

            <Route path="/schedules" element={<WeeklyTimetableView />} />
            <Route path="/booking/week" element={<ScheduleCalendarPage />} />
            <Route path="/billing" element={<FinanceRouteGate><TuitionManagementView /></FinanceRouteGate>} />
            <Route path="/customer/pass" element={<><MyPassView /><ConsentSignatureModal /></>} />
            <Route path="/customer/booking" element={<MemberBookingView />} />
            <Route path="/passes" element={<PassesListPage />} />
            <Route path="/lockers" element={<LockersGridPage />} />
            <Route path="/settings/roles" element={<RolesPage />} />
            <Route path="/onboarding/quick" element={<Navigate to="/workspace" replace />} />
            {/* 사업장 미선택 시 게이트가 Selector 표시. org 확정 후 /workspace 로 보냄 */}
            <Route path="/onboarding/org" element={<Navigate to="/workspace" replace />} />
            <Route path="/workspace" element={<IndustryAppRouter />} />
            <Route path="/workspace/*" element={<IndustryAppRouter />} />

            {/* Capability 동적 리소스 경로 선언적 라우트 매핑 (Refine 사이드바 연동) */}
            {CAPABILITY_ROUTE_PATHS.map((path) => (
              <React.Fragment key={path}>
                <Route path={`/${path}`} element={<IndustryAppRouter />} />
                <Route path={`/${path}/*`} element={<IndustryAppRouter />} />
              </React.Fragment>
            ))}
          </Route>
        </Route>

        {import.meta.env.VITE_E2E === "1" ? (
          <>
            <Route path="/e2e/shuttle" element={<VehicleShuttleManagementView />} />
          </>
        ) : null}
        <Route path="/c/:code" element={<PublicOrgLandingPage />} />
        <Route path="/c/:code/consultation" element={<PublicOrgLandingPage mode="consultation" />} />
        <Route path="/p/:slug" element={<PublicStoreLandingPage />} />
        <Route path="/claim/:token" element={<ClaimTokenPage />} />
        <Route path="/invite/accept" element={<AcceptInviteLandingPage />} />
        <Route path="/invite/staff/:token" element={<AcceptStaffInvitePage />} />
        <Route path="/signup/customer" element={<CustomerSignUpFlow />} />
        <Route path="/auth/recovery" element={<RecoveryPasswordPage />} />
        <Route path="/terms" element={<LegalPageView page="terms" />} />
        <Route path="/privacy" element={<LegalPageView page="privacy" />} />
        <Route path="/support" element={<LegalPageView page="support" />} />
        <Route path="/pricing" element={<LegalPageView page="pricing" />} />

        <Route
          element={
            <Authenticated
              key="unauthenticated-routes"
              fallback={<Outlet />}
            >
              <NavigateToResource />
            </Authenticated>
          }
        >
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<AuthPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
      <ConfirmDialog />
      <ToastContainer />
      <UnsavedChangesNotifier />
    </Refine>
  );
};

export const App: React.FC = () => {
  const envMisconfigured = isProductionEnvMisconfigured();
  React.useEffect(() => {
    installAuthInterceptor();
    // OAuth 콜백 오류를 URL에서 치우고 sessionStorage에 남겨 login/signup 이 소비한다
    stashOAuthCallbackErrorFromLocation();
  }, []);
  if (envMisconfigured) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4 shadow-sm">
          <h1 className="text-lg font-black text-slate-900">서비스 연결 설정이 필요합니다</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            프로덕션 서버 환경 변수(<code className="text-xs bg-slate-100 px-1 py-0.5 rounded">VITE_SUPABASE_URL</code> / <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">VITE_SUPABASE_ANON_KEY</code>)가 구성되지 않아 안전을 위해 앱 실행을 중단했습니다.
          </p>
          <Button type="button" variant="primary" size="lg" onClick={() => window.location.reload()}>
            다시 확인
          </Button>
        </div>
      </main>
    );
  }
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <AuthProvider>
            <OrganizationProvider>
              <AppProvider>
                <OverlayProvider>
                  <GlobalNetworkStatusBar />
                  <SupabaseRoleSync />
                  <InPlaceReAuthModal />
                  <AppBootstrapGate>
                    <RefineApp />
                  </AppBootstrapGate>
                  {/* DevToolsSandboxBar 마운트 비활성화 (사용자 요청) */}
                </OverlayProvider>
              </AppProvider>
            </OrganizationProvider>
          </AuthProvider>
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
};

export default App;
