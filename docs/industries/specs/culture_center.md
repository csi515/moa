# 업종 스펙: 문화센터·평생교육원 (`culture_center`)

- **Preset ID**: `culture_center` (`src/app/presets/categories/educationPresets.ts`)
- **UI 형태**: `GenericIndustryShell`
- **성숙도 (`readinessLevel`)**: `verified`
- **노출 경로**: `QuickSetupPage` 노출 (`CreateOrganizationWizard` 미노출)

---

## 1. 사업 모델 및 사용자 역할
- **사업 모델**: 학기제 강좌 개설, 강의실-강사-시간표 배정, 수강생 출결·수강료 청구, 강사료 RS(수익배분) 정산 및 디지털 위탁계약
- **용어**: 고객 → `회원/수강생`, 직원 → `강사`, 공간 → `강의실/실습실`, 상품 → `학기수강권`, 요금 → `수강료`, 수업 → `강좌`

## 2. 활성 및 필수 Capability 조합
- **필수 (`requiredCapabilities`)**: `booking`, `instructor_match`, `seat_room`, `commission_payroll`, `digital_contract`
- **기본 활성 (`capabilities`)**: `booking`, `instructor_match`, `seat_room`, `commission_payroll`, `digital_contract`, `passes`, `attendance`, `billing_invoicing`, `feedbacks`
- **선택 (`optionalCapabilities`)**: `passes`, `attendance`, `billing_invoicing`, `feedbacks`

## 3. 업종 특화 차이점 및 참고사항
- 별도 전용 폴더(`src/industries/`) 없이 `GenericIndustryShell` + 선언적 Capability 조합만으로 `verified` 등급을 달성한 표준 모델 업종입니다.
