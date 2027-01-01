# 업종 스펙: 피아노 학원 (`piano`)

- **Preset ID**: `piano` (`src/app/presets/categories/educationPresets.ts`)
- **UI 형태**: 전용 모듈 (`src/industries/piano/`, `GenericIndustryShell` 래핑)
- **성숙도 (`readinessLevel`)**: `verified` (Soft launch 기준 핵심 업종)
- **노출 경로**: `QuickSetupPage` + `CreateOrganizationWizard` 모두 노출

---

## 1. 사업 모델 및 사용자 역할
- **사업 모델**: 1:1 레슨·연습실 배정, 원생 등하원 출결(강사/원장 수동 출결 · 타임라인, 학생 태블릿 키오스크/PIN 출결 비활성·제거), 월 교습비·회차권 수납, 교재 판매·재고·진도/완곡 관리
- **역할**: `원장` (전권), `전임강사` (`attendance:*`, `passes:view`, `consultation:*`), `파트강사` (`attendance:checkin`)
- **용어 (`terms`)**: 고객 → `원생`, 직원 → `선생님`, 공간 → `연습실`, 상품 → `수강권`, 요금 → `교습비`, 수업 → `피아노레슨`, 진도 → `진도`

## 2. Capability 조합
- **필수 (`requiredCapabilities`)**: `attendance`, `passes`, `billing` (`attendanceDefault: false`, `runsPinCheckInSideEffects: false`)
- **기본 활성 (`capabilities`)**: `seat_room`, `attendance`, `passes`, `billing`, `trial_funnel`
- **Opt-in (`optionalCapabilities`)**: `seat_room`, `trial_funnel`, `commerce`, `curriculum_progress`, `retention_marketing`, `vehicle_shuttle`, `membership_referral_tree`

## 3. 전용 화면 및 업종 고유 규칙
- **주요 전용 뷰 (`src/industries/piano/viewMap.tsx`, `components/`)**:
  - **시간표·수업·출결**: `schedule/` (`PianoScheduleView`, `StudentTimetableMoveModal` 임시 수업 이동/복구 — `core.schedule_temporary_moves` DB 영속화), `lessons/` (`TodayLessonView` 오늘 수업), `attendance/` (`PianoAttendanceView` 시간대별 타임라인·일괄 등원), `makeup/` (`MakeupManagementView` 보강권 발급·보강 예약)
  - **연습실·연습**: `practiceRooms/` (`PracticeRoomBookingView`, `PianoRoomTuningModal` 조율 상태 점검), `practice/` (`PracticeRecordsView`)
  - **수납·패밀리·교재**: `family/` (`PianoFamilyManagementView` 형제 할인·공용 크레딧 묶음 수납), `textbooks/` (`TextbookManagementView`, `textbookSaleService`, `textbookPaymentAtomic` 교재 판매·재고 차감·수강료 연동), 학원 장부 월 마감 잠금(`core.monthly_ledger_closings`, `monthlyLedgerClosingService.ts`)
  - **교육·행사·리소스**: `education/` (`EducationManagementView` — 커리큘럼·과제·성취도·리포트), `songProgress/` (`SongProgressStaffView` 완곡 스탬프), `recitals/` (`RecitalManagementView`), `resources/` (`ResourceManagementView`)
- **고유 비즈니스 룰**:
  - **출결**: 학생 PIN 키오스크/태블릿 자율 출석은 비활성화되었으며(`plugin.ts`, `TodayLessonView.tsx`), 강사·원장이 수동으로 출결(`DAY_ATTENDANCE`) 및 회차 차감(`savesAttendanceWithPass: true`)을 처리합니다.
  - **결제·교재 연동**: `includesLinkedBillingIncome: true` 설정으로 수강료·교재 판매 내역이 재무 장부 수입과 연동됩니다.
  - **용어·운영 범위**: 사업주·강사 전용 ERP(소비자/학부모 포털 로그인 제거 완료), 퇴원 라벨(`usesWithdrawalExitLabel: true`), 칭찬 스탬프(`ACADEMY_PRAISE`), 보호자 연락처는 원내 명부(`core.parent_student_links`)로 관리.

## 4. 전용 DB 스키마 (`piano.*`, 21개 테이블) 및 연계 `core.*` 테이블
- **원생·반·출결·수업**: `piano.customers`, `piano.class_members`, `piano.attendance`, `piano.lesson_records`, `piano.practice_records`
- **교재·판매·재고**: `piano.textbooks`, `piano.textbook_sales`, `piano.textbook_payments`, `piano.textbook_inventory_transactions`
- **진도·과제·행사·재무**: `piano.songs`, `piano.song_progress`, `piano.curriculum_levels`, `piano.curriculum_items`, `piano.student_curriculum_progress`, `piano.weekly_assignments`, `piano.assignment_items`, `piano.achievements`, `piano.learning_reports`, `piano.events`, `piano.performance_videos`, `piano.expenses`
- **최근 연계 `core.*` 영속 테이블**: `core.monthly_ledger_closings` (`20261231000000_piano_monthly_ledger_closing.sql`), `core.schedule_temporary_moves` (`20261231120000_schedule_temporary_moves.sql`)

## 5. 검증 및 런칭 게이트
- **단위/계약 테스트**: `src/industries/piano/pianoAcademyCompleteness.test.ts`, `src/industries/piano/config/canonicalTabs.test.ts`, `src/industries/piano/services/textbookPaymentAtomic.test.ts`, `src/capabilities/scheduling/infrastructure/temporaryMovesService.test.ts`
- **E2E**: `tests/e2e/piano-wave1-ops-smoke.spec.ts`, `tests/e2e/piano-director-lifecycle.spec.ts`, `tests/e2e/director-signup-journey.spec.ts` (`npm run test:e2e:piano`)
- **Soft Launch 체크리스트**: [`docs/testing/PIANO_SOFT_LAUNCH_CHECKLIST.md`](../../testing/PIANO_SOFT_LAUNCH_CHECKLIST.md)
