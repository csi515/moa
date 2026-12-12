# Capability 전수 카탈로그 (`CAPABILITY_CATALOG`)

`src/capabilities/` 하위 **127개 Capability** (`_shared` 제외)의 실측 성숙도, 레지스트리 등록 현황, 중복/Alias 정리 및 제품 범위(`Moa` vs `EP_Apps` vs `비활성/제거 대상`) SSOT입니다.

> **레지스트리 실측 요약**:
> - `CAPABILITY_IDS` (`src/capabilities/_shared/capabilityTypes.ts`): **126개**
> - `CAPABILITY_MANIFESTS` (`src/capabilities/index.ts`): **126개** (`finance` 미등록)
> - `CAPABILITY_BUNDLES` (`src/app/presets/capabilityBundles.ts`): **117개** (주석의 "61개"는 구버전 표기)
> - 프리셋 실제 연결: **61개** / 프리셋 미연결(`NOT_IN_PRESETS`): **66개**

---

## 1. `VERIFIED` (21개) — 핵심 업무 흐름·DB·RLS·검증 확인

> **주의**: 아래 목록 중 `EP_Apps` 이관 대상(5종: `approval_workflow`, `mbo`, `patent_ip_asset`, `research_project`, `sop_risk_assessment`)은 구현은 존재하나 Moa 제품 범위에서 제외(`hiddenInMoa` 대상)됩니다.

| Capability ID | 핵심 책임 | 비고 / 스펙 |
| :--- | :--- | :--- |
| `attendance` | 출결 체크인/원장, 오프라인 큐 | [`specs/attendance.md`](specs/attendance.md) |
| `billing` | 수납·청구·환불·결제 원장 (`payments` + 3 RPC) | [`specs/billing.md`](specs/billing.md) |
| `booking` | 예약 슬롯·충돌 감지·리스케줄 | [`specs/booking.md`](specs/booking.md) |
| `commerce` | 상품·POS 판매·반품·재고·포인트 (14테이블, 8 RPC) | [`specs/commerce.md`](specs/commerce.md) |
| `field_dispatch` | 현장 출동/배차 작업 | Moa 현장서비스 |
| `locker` | 사물함 배정·이용·만료 | Moa 피트니스/사우나/스터디 |
| `makeup_lesson_pass` | 보강·보충 회차권 관리 | Moa 교육 |
| `passes` | 수강권·이용권·횟수권 차감/이력 | [`specs/passes.md`](specs/passes.md) |
| `resources` | 시설/룸 예약 (`core/resources`와 중복 정리 필요) | Moa 공간/교육 |
| `roster` | 고객/원생/회원 명부·등록·일괄등록 | [`specs/roster.md`](specs/roster.md) |
| `scheduling` | 가용성·캘린더·수용량 관리 | [`specs/scheduling.md`](specs/scheduling.md) |
| `space_turnaround` | 공간 회전/정비 상태 전환 | Moa 공간 |
| `supply_restock` | 비품/소모품 재입고 요청 | Moa 매장 |
| `trial_funnel` | 체험/상담 리드 퍼널 (`trial_leads`, `consultations`) | Moa 학원/피트니스 |
| `vehicle_shuttle` | 셔틀 노선·정류장 (`shuttle_ride_requests` 마이그레이션 누락 주의) | Moa 학원/케어 |
| `waitlist_queue` | 대기열 관리 (`booking_waitlists` DB 실연동) | Moa 예약/매장 |
| `approval_workflow`, `mbo`, `patent_ip_asset`, `research_project`, `sop_risk_assessment` | 전자결재, MBO, 특허/IP, 연구과제, 작업표준/위험성평가 | **`EP_Apps` 이관/숨김 대상** |

---

## 2. `PERSISTED` (26개) — 실 DB 테이블·RLS 존재 (운영 검증 보강 필요)

- **Moa 범위 (23개)**: `achievement_quest_badge`, `credit_wallet`(UI 없음, 서비스/DB 완비), `curriculum_progress`, `daily_care_report`, `digital_guestbook`, `emergency_alert_broadcast`, `entry_pass_ticket`, `event_contest_hub`, `facility_incident_report`, `intake_assessment`, `learning_journal`, `level_assessment`, `loyalty_stamp`, `meal_survey`, `nps_survey_collector`, `parking_validator`, `promotional_deal`, `shuttle_dispatch`, `substitute_dispatch`, `task_pipeline`, `volunteer_activity`, `workplace_policy`
- **`EP_Apps` 이관/숨김 대상 (4개)**: `change_management`, `office_supply_request`, `quality_inspection`, `whistleblower_grievance`

---

## 3. `PARTIAL` (49개) — 유령 DB 테이블 및 로컬/제네릭 의존 (비활성/제거 우선 대상)

> **오너 결정 반영 (`docs/PRODUCT_SCOPE.md` 결정 3)**: Refine이 호출하는 **43개 리소스 테이블이 `supabase/migrations/`에 미존재**합니다. 해당 기능들은 미완성 비활성/제거 대상이며, AI 도구는 이를 정상 DB 연동 기능으로 오인해 사용하지 말아야 합니다.

- **Refine 유령 테이블 (42개 `PARTIAL`)**:
  - **Moa 성격 (21개 — DB 미구현 비활성/제거 대상)**: `certificate_issuance`, `coatroom_baggage`, `consumable_dispenser`, `custom_order_craft`, `customer_blacklist_guard`, `daily_pos_reconciliation`, `digital_contract`, `exhibition_art_curation`, `inventory`(`inventory_items` 미존재, `commerce`로 대체), `key_access_control`, `locker_emergency_override`, `lost_card_rfid`, `mentor_mentee_match`, `petty_cash_expense`, `service_warranty_claim`, `shift_schedule`, `simple_pl_cashflow`, `sound_broadcast_schedule`, `study_group_study_hall`, `uniform_safety_gear`, `valet_key_custody`, `vip_concierge_preference`
  - **`EP_Apps` 이관/숨김 대상 (20개)**: `budget_ceiling_quota`, `calibration_metering`, `energy_utility_meter`, `fefo_lot_tracker`, `field_audit_trail`, `fixed_asset_depreciation`, `franchise_supervision`, `hazardous_waste_log`, `leave_management`(`staff_leave_*` 미존재), `media_asset_dam`, `nda_privacy_audit`, `onboarding_checklist`, `prepaid_tax_withholding`, `procurement_3way_match`, `royalty_profit_share`, `safety_work_permit`, `skills_matrix_cert`, `sublease_space_contract`, `vehicle_mileage_log`, `vendor_scorecard`
- **`localStorage` / 제네릭 저장소 / 부분 서비스 (7개)**:
  - `ledger_simple`, `table_order_kds`, `treatment_chart`, `recipe_bom` (`useGenericEntityRecords`), `safety_consent` (`opsPersistenceService`), `parent` (`services/storage`), `consultation` (순수 UI/로직)

---

## 4. `UI_ONLY` (26개) · `ISOLATED` (1개) · `DEPRECATED` (4개)

- **`UI_ONLY` (26개 — 인메모리 `useState` 목업, DB 영속화 없음)**:
  - Moa 성격 (23개): `commission_payroll`, `deposit_escrow`, `diet_body_log`, `enrollment`(테스트 0), `equipment_lifecycle`, `exam_grade_analytics`, `feedbacks`, `hygiene_haccp_log`, `instructor_match`, `kiosk_staff_call`, `lost_found`, `membership_referral_tree`, `package_split_billing`, `pickup_orders`, `rental_equipment`, `retention_marketing`, `seat_room`, `seat_timer_billing`, `treatment_portfolio`, `waitlist_turn_queue`, `work_attendance_payroll`, `work_order_kanban`(19줄 스텁)
  - `EP_Apps` 이관/숨김 대상 (3개): `electronic_lab_notebook`, `hazardous_substance_msds`, `vendor_ap_invoice`
- **`ISOLATED` (1개)**: `baby_food_coop` (`baby_food_coop` 단일 업종 전용 인메모리 UI)
- **`DEPRECATED` (4개 — 통합/제거 대상)**: `finance`(`billing` 통합), `transport`(`vehicle_shuttle`로 Alias), `consultation_crm`(UI 0 스텁), `billing_invoicing`(`localStorage` 전용)

---

## 5. 중복 및 Alias 역전 주의사항

1. `billing` (`VERIFIED`) ↔ `billing_invoicing` (`DEPRECATED`): `CAPABILITY_ALIASES`가 실전 `billing`을 `billing_invoicing`으로 역전 매핑하므로 신규 코드는 반드시 `billing` 사용.
2. `consultation` (`PARTIAL`) / `trial_funnel` (`VERIFIED`) ↔ `consultation_crm` (`DEPRECATED`, UI 0): 상담 리드 퍼널은 `trial_funnel` 우선 사용.
3. `waitlist_queue` (`VERIFIED`, DB 실연동) ↔ `waitlist_turn_queue` (`UI_ONLY` 목업): DB 영속 대기열은 `waitlist_queue` 사용.
4. `vehicle_shuttle` (`VERIFIED`, 단 `shuttle_ride_requests` 미생성) / `shuttle_dispatch` (`PERSISTED`, DB 완비) ↔ `transport` (`DEPRECATED`).
5. `attendance` (`VERIFIED`) ↔ `work_attendance_payroll` (`UI_ONLY`).
6. `commerce` (`VERIFIED`, 14테이블) ↔ `inventory` (`PARTIAL`, `inventory_items` 유령 테이블): 재고·상품·판매는 `commerce` 사용.
