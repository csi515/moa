# 업종 스펙: 헬스장 / 피트니스 센터 (`gym_fitness`)

- **Preset ID**: `gym_fitness` (`src/app/presets/categories/fitnessPresets.ts`, 별칭 `gym`)
- **UI 형태**: 전용 모듈 래퍼 (`src/industries/gym/`)
- **성숙도 (`readinessLevel`)**: `persisted`
- **노출 경로**: `QuickSetupPage` + `CreateOrganizationWizard`(`gym`) 모두 노출

---

## 1. 사업 모델 및 사용자 역할
- **사업 모델**: 기간제/횟수제 헬스 회원권, 출결 체크, 락커/운동복 대여, PT·바디 로그·간편 장부·리텐션 마케팅
- **용어**: 고객 → `회원`, 직원 → `트레이너`, 공간 → `운동존/머신존`, 상품 → `헬스이용권`, 요금 → `월회비`, 수업 → `PT`

## 2. 활성 및 필수 Capability 조합
- **필수 (`requiredCapabilities`)**: `passes`, `attendance`, `locker`
- **기본 활성 (`capabilities`)**: `passes`, `attendance`, `locker`, `rental_equipment`, `ledger_simple`, `retention_marketing`, `diet_body_log`, `lost_found`, `digital_contract`, `equipment_lifecycle`, `package_split_billing`, `work_attendance_payroll`, `promotional_deal`
- **선택 (`optionalCapabilities`)**: `rental_equipment`, `ledger_simple`, `retention_marketing`, `diet_body_log`, `lost_found`, `digital_contract`, `equipment_lifecycle`, `package_split_billing`, `work_attendance_payroll`, `promotional_deal`

## 3. 업종 특화 차이점 및 참고사항
- `src/industries/gym/`은 얇은 래퍼 모듈로 대부분의 화면과 로직을 Core 및 공통 Capability(`passes`, `attendance`, `locker`)에 위임합니다.
