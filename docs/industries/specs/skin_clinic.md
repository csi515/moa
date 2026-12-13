# 업종 스펙: 피부관리실·에스테틱 (`skin_clinic`)

- **Preset ID**: `skin_clinic` (`src/app/presets/categories/beautyPresets.ts`)
- **UI 형태**: 전용 모듈 (`src/industries/skin/`)
- **성숙도 (`readinessLevel`)**: `persisted`
- **노출 경로**: `QuickSetupPage` + `CreateOrganizationWizard` 모두 노출

---

## 1. 사업 모델 및 사용자 역할
- **사업 모델**: 케어룸 시술 예약, 관리 회차권 차감, 피부/시술 차트 관리, 홈케어 화장품 소매 판매, 에스테티션 근무시간·커미션 정산
- **용어 (`terms`)**: 고객 → `고객/회원`, 직원 → `에스테티션`, 공간 → `케어룸/스킨케어실`, 상품 → `관리회차권`, 요금 → `관리비`, 수업 → `스킨케어`

## 2. 활성 및 필수 Capability 조합
- **필수 (`requiredCapabilities`)**: `booking`, `passes`, `treatment_chart`
- **기본 활성 (`capabilities`)**: `booking`, `passes`, `treatment_chart`, `consultation_crm`, `inventory`, `commission_payroll`, `package_split_billing`
- **선택 (`optionalCapabilities`)**: `consultation_crm`, `inventory`, `commission_payroll`, `package_split_billing`

## 3. 전용 화면·서비스 및 업종 고유 규칙
- **전용 화면 (`src/industries/skin/components/`)**:
  - `SkinHubs.tsx`, `dashboard/SkinDashboardView.tsx`, `members/MemberListView.tsx`, `instructors/InstructorListView.tsx`
  - `charts/SkinChartTab.tsx`: 고객별 피부 상태·시술 내역·권장 재방문 주기(`careIntervalDays`) 관리.
  - `retail/SkinRetailView.tsx` + `services/skinRetailService.ts`: 홈케어 화장품 등록·재고·판매(`skinRetailCatalogMigrate.ts` 레거시 카탈로그 이관 포함).
  - `settings/StaffHoursFields.tsx` + `staffHours.ts`: 에스테티션별 시술 가능 근무시간 설정.
- **단위 테스트**: `src/industries/skin/skinRosterBoundary.test.ts`, `src/industries/skin/services/skinRetailCatalogMigrate.test.ts`
- **공통 규칙 참조**: 예약·회차권 상세 규칙은 [`docs/capabilities/specs/booking.md`](../../capabilities/specs/booking.md), [`docs/capabilities/specs/passes.md`](../../capabilities/specs/passes.md)를 따릅니다.
