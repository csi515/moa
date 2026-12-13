# 업종 스펙: 필라테스 스튜디오 (`pilates`)

- **Preset ID**: `pilates` (`src/app/presets/categories/fitnessPresets.ts`)
- **UI 형태**: 전용 모듈 (`src/industries/pilates/`)
- **성숙도 (`readinessLevel`)**: `verified`
- **노출 경로**: `QuickSetupPage` + `CreateOrganizationWizard` 모두 노출

---

## 1. 사업 모델 및 사용자 역할
- **사업 모델**: 1:1/듀엣/그룹 기구 필라테스 레슨 예약, 횟수권 차감, 강사 매칭, 기구룸/락커 배정, 체형·바디 로그 및 용품 판매
- **용어 (`terms`)**: 고객 → `회원`, 직원 → `강사`, 공간 → `기구룸/개인실`, 상품 → `회원권/회차권`, 요금 → `레슨비`, 수업 → `필라테스레슨`

## 2. 활성 및 필수 Capability 조합
- **필수 (`requiredCapabilities`)**: `booking`, `passes`, `instructor_match`
- **기본 활성 (`capabilities`)**: `booking`, `passes`, `instructor_match`, `seat_room`, `locker`, `diet_body_log`, `commission_payroll`, `digital_contract`, `equipment_lifecycle`, `membership_referral_tree`, `promotional_deal`
- **선택 (`optionalCapabilities`)**: `seat_room`, `locker`, `treatment_chart`, `diet_body_log`, `commission_payroll`, `digital_contract`, `equipment_lifecycle`, `membership_referral_tree`, `promotional_deal`

## 3. 전용 모듈 구성 및 업종 고유 규칙
- **전용 구성 (`src/industries/pilates/`)**:
  - `layout/PilatesSidebar.tsx`, `viewMap.tsx`, `config/nav.tsx`, `config/passConfig.ts` (필라테스 전용 수강권/회차권 설정), `payrollExpenseCategory.ts`, `expenseCategories.ts`
  - `services/merchandise/pilatesMerchandiseService.ts`: 양말·스트랩 등 스튜디오 용품 판매 서비스.
- **고유 참고사항**:
  - 예약·회차권 차감의 상세 규칙은 [`docs/capabilities/specs/booking.md`](../../capabilities/specs/booking.md), [`docs/capabilities/specs/passes.md`](../../capabilities/specs/passes.md)를 따릅니다.
  - `src/core/types/schedule.ts` 내 `'reformer'` 레거시 타입 참조에 유의합니다.
