# 업종 스펙: 어린이집·유치원 (`daycare`)

- **Preset ID**: `daycare` (`src/app/presets/categories/educationPresets.ts`)
- **UI 형태**: 전용 모듈 (`src/industries/daycare/`)
- **성숙도 (`readinessLevel`)**: `persisted`
- **노출 경로**: `QuickSetupPage` + `CreateOrganizationWizard` 모두 노출

---

## 1. 사업 모델 및 사용자 역할
- **사업 모델**: 원아 등하원 출결, 월 보육료 청구·수납, 투약 의뢰·일일 알림장·사고 기록·법정 서류(`care/`), 등하원 안전 동의 및 통학 셔틀 운영
- **용어 (`terms`)**: 고객 → `원아/학부모`, 직원 → `담임교사`, 공간 → `보육실(반)`, 상품 → `입학/원서`, 요금 → `보육료`, 수업 → `일일활동`

## 2. 활성 및 필수 Capability 조합
- **필수 (`requiredCapabilities`)**: `attendance`, `billing_invoicing`
- **기본 활성 (`capabilities`)**: `attendance`, `billing_invoicing`, `consultation_crm`, `safety_consent`, `vehicle_shuttle`, `hygiene_haccp_log`
- **선택 (`optionalCapabilities`)**: `consultation_crm`, `safety_consent`, `vehicle_shuttle`, `hygiene_haccp_log`

## 3. 전용 화면 및 업종 고유 규칙
- **전용 케어 모듈 (`src/industries/daycare/care/`)**:
  - `CareIncidentView.tsx`: 원아 사고 발생 시각(KST 영업일 기준), 조치 내용 기록 저장 및 보호자 알림(`notifyBookingChange`) 전송.
  - 투약 의뢰·알림장·법정 보육 서류 관리 뷰.
- **고유 비즈니스 룰**:
  - 등하원 안전 동의(`safety_consent`) 및 차량 셔틀(`vehicle_shuttle`)과 연동되어 보호자 알림과 현장 안전 기록을 유지합니다.
  - 공통 출결·수납 규칙은 [`docs/capabilities/specs/attendance.md`](../../capabilities/specs/attendance.md), [`docs/capabilities/specs/billing.md`](../../capabilities/specs/billing.md)를 따릅니다.
