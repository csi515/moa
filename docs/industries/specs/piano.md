# 업종 스펙: 피아노 학원 (`piano`)

- **Preset ID**: `piano` (`src/app/presets/categories/educationPresets.ts`)
- **전용 모듈**: `src/industries/piano/` (183파일, `GenericIndustryShell` 래핑)
- **성숙도**: `verified` (Soft launch 기준 핵심 업종)
- **노출 경로**: `QuickSetupPage` + `CreateOrganizationWizard` 모두 노출

---

## 1. 사업 모델 및 역할
- **사업 모델**: 레슨·연습실 배정, 원생 등하원 출결(키오스크), 월 교습비/회차권 수납, 교재·진도 관리
- **역할**: 원장, 전임강사, 파트강사

## 2. Capability 조합
- **필수 (`requiredCapabilities`)**: `attendance`, `passes`, `billing_invoicing` (실제 결제 처리는 `billing` 기반)
- **기본 활성**: `seat_room`, `consultation_crm` (및 `trial_funnel` 퍼널)
- **Opt-in**: 리텐션 마케팅, 셔틀(`vehicle_shuttle`), 추천 등 (Wave-1 축소 반영)

## 3. 업종 특화 차이점 및 DB
- **전용 DB 스키마 (`piano.*`, 21개 테이블)**: `piano.attendance`, `piano.customers`, `piano.lesson_records`, `piano.textbooks` 등
- **용어**: 고객 → 원생, 직원 → 선생님/강사, 상품 → 수강권/교재

## 4. 검증 및 런칭 게이트
- **E2E**: `e2e/` 및 `tests/e2e/piano-wave1-ops-smoke.spec.ts`, `tests/e2e/director-signup-journey.spec.ts` (`npm run test:e2e:piano`)
- **Soft Launch 체크리스트**: [`docs/testing/PIANO_SOFT_LAUNCH_CHECKLIST.md`](../../testing/PIANO_SOFT_LAUNCH_CHECKLIST.md)
