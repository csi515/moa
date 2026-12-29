# Moa-v2 제품 범위 및 아키텍처 경계 결정서 (Product Scope)

이 문서는 **Moa-v2**가 다루는 제품 영역과 **EP_Apps**와의 경계, 그리고 2026-12 전수 감사에서 확정된 오너 결정 사항(`OWNER_DECISION_REQUIRED` 해소 결과)을 정의합니다.

---

## 1. 제품 정체성: Moa vs EP_Apps

| 구분 | **Moa-v2 (현행 저장소)** | **EP_Apps (별도 제품 영역)** |
| :--- | :--- | :--- |
| **타깃 고객** | 소규모 매장, 학원, 스튜디오, 웰니스, 케어 사업장 (SMB / 1인~소규모 팀) | 중견·기업용 업무관리(ERP/ISO/제조/R&D/전사 결재) |
| **핵심 업무** | 출결, 예약/스케줄, 수강권/이용권, 수납/결제, 재고/POS, 락커/셔틀 | MBO 성과관리, 다단계 전자결재, 3-Way 구매매칭, 4M 변경관리, ELN, 특허/IP, MSDS, 내부고발 |
| **아키텍처** | **Core – Capability – Preset** (3계층 단일화, 중간 Domain Capability 금지) | 별도 제품 코드베이스로 분리 대상 |

> **AI 개발 도구 절대 수칙**: Moa-v2에 신규 업종이나 기능을 추가할 때, 기업용(EP_Apps) 워크플로우를 Moa 표준으로 가정하거나 임의로 구현하지 않습니다.

---

## 2. 확정된 오너 결정 사항 (2026-12 전수 감사 기준)

### 결정 1. 기업형 프리셋 6종 및 엔터프라이즈 Capability 27종 제거 완료 (4종은 Moa 기능으로 유지)
기존 코드베이스에 잔존하던 기업형 프리셋과 순수 엔터프라이즈 Capability는 **Moa-v2에서 코드 및 DB 객체 제거를 완료**했습니다 (`20261209190000_drop_mbo_objects.sql`, `20261210100000_drop_risk_assessment_office_supply.sql`, `20261213000000_drop_ep_apps_objects.sql`).

- **제거 완료된 기업형 프리셋 6종 (`enterprisePresets.ts`)**:
  `general_enterprise`, `manufacturing_light`, `procurement_distribution`, `iso_ims_enterprise`, `iso_human_capital`, `rnd_lab_management` (및 `corp_inhouse_gym`, `corp_hotdesking`, `corp_shared_equipment`, `EpZeroSetupWizard`, `epRoleSeed`, `CompanyAppLauncherDashboard`, `WorkspaceIntranetHubPage`, `RndPortalPage`)
- **제거 완료된 엔터프라이즈 Capability 27종**:
  `mbo`, `sop_risk_assessment` (기존 제거) + `patent_ip_asset`, `research_project`, `electronic_lab_notebook`, `hazardous_substance_msds`, `leave_management`, `procurement_3way_match`, `whistleblower_grievance`, `nda_privacy_audit`, `franchise_supervision`, `fixed_asset_depreciation`, `budget_ceiling_quota`, `field_audit_trail`, `vendor_scorecard`, `calibration_metering`, `hazardous_waste_log`, `safety_work_permit`, `skills_matrix_cert`, `onboarding_checklist`, `prepaid_tax_withholding`, `royalty_profit_share`, `sublease_space_contract`, `fefo_lot_tracker`, `vehicle_mileage_log`, `energy_utility_meter`, `media_asset_dam`
- **Moa 프리셋 연계로 유지 확정된 4종**:
  `vendor_ap_invoice` (`hair_salon`, `cafe`, `restaurant`, `auto_repair`), `quality_inspection` (`auto_repair`, `craft_repair`), `change_management` (`auto_repair`, `craft_repair`), `approval_workflow` (`shared_office`)

### 결정 2. Core 내 혼재된 6개 도메인 로직 → 향후 Capability로 분리
현행 `src/core/`에 잔존하는 아래 6개 영역의 업종/도메인 비즈니스 로직은 **Core의 이상적 책임이 아니며, 향후 Capability 계층으로 분리·이관할 대상**입니다.
- `src/core/schedules/` (예약 상태머신, 세션패스 차감, 보강, 상담 QR)
- `src/core/parent/` (직원용 보호자 연락처/관계 연결 디렉터리만 유지; 소비자 포털 RPC·테이블은 제거됨)
- `src/core/resources/` (`capabilities/resources`와 중복된 시설 예약 서비스)
- `src/core/transport/` (`capabilities/transport`와 중복된 셔틀 요청/헬퍼)
- `src/core/students/` (학원 `billingMode`, 학년/레벨 등)
- `src/core/lessons/` (레슨 기록 CRUD)

> **개발 수칙**: 위 6개 Core 디렉터리에는 신규 업종/비즈니스 규칙을 추가하지 않으며, 신규 기능은 반드시 대응 `src/capabilities/` 모듈에서 구현합니다.

### 결정 3. 유령 DB 테이블 및 DB 미생성 테이블(`staff_leave_*`) → 미완성 기능 비활성/제거 대상
- Refine `useList`/`useCreate`를 호출하나 `supabase/migrations/`에 테이블이 생성된 적 없는 **유령 리소스 테이블**과, 마이그레이션에 미생성 상태인 인사 휴가 테이블(`staff_leave_balances`, `staff_leave_requests`) 관련 기능은 **미완성 기능으로서 비활성 또는 제거 대상**으로 분류합니다. (참고: `shuttle_ride_requests`는 DB 마이그레이션 및 RLS 하드닝이 완료되어 실연동 중입니다.)
- 상세 목록은 [`docs/capabilities/CAPABILITY_CATALOG.md`](capabilities/CAPABILITY_CATALOG.md)를 참조합니다.
