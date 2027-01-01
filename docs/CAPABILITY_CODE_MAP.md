# Capability Code Map (자동 생성)

> `npm run docs:code-map` (`scripts/generate-capability-code-map.mjs`)으로 생성됩니다.
> 총 **97개** Capability 디렉터리의 UI · 도메인/서비스 · 테스트 진입점을 1-hop으로 안내합니다. (경로 접두어: `src/capabilities/<id>/`)

| Capability ID | 표시명 | 주요 UI (`ui/` · `components/`) | 도메인 · 서비스 | 테스트 |
| :--- | :--- | :--- | :--- | :--- |
| `achievement_quest_badge` | 성취 퀘스트 & 0원 W3C SVG 디지털 뱃지 수여 엔진 | `ui/AchievementQuestBadgeView.tsx` | `domain/achievementQuestEngine.ts` | `domain/achievementQuestEngine.test.ts` |
| `approval_workflow` | 전사 범용 전자결재 및 기안 승인 워크플로 | `ui/ApprovalDraftModal.tsx`, `ui/ApprovalLinePicker.tsx` (+3) | `domain/approvalEngine.ts`, `domain/approvalLine.ts` (+2) | `domain/approvalEngine.test.ts`, `domain/approvalLine.test.ts` (+1) |
| `attendance` | 출결 | `ui/AttendanceFeatureToggle.tsx`, `ui/AttendanceKioskPage.tsx` (+5) | `application/attendanceEventPublisher.ts`, `application/attendanceService.ts` (+16) | `application/attendanceService.test.ts`, `application/pinCheckInSideEffectPlugin.test.ts` (+13) |
| `baby_food_coop` | 이유식품앗이·정산 | `ui/BabyFoodCoopManagementView.tsx`, `ui/BabyProfileCard.tsx` (+4) | - | `ui/babyFoodCoop.test.ts` |
| `billing` | 수납 | `components/index.ts`, `components/tuition/CombinedPaymentModal.tsx` (+25) | `finance/application/combinedPaymentSelection.ts`, `finance/application/combinedPaymentSubmit.ts` (+8) | `components/tuition/TuitionInvoiceShareModal.test.ts`, `finance/application/combinedPaymentSelection.test.ts` (+23) |
| `billing_invoicing` | 정기청구·미수원장 | `ui/BillingInvoicingView.tsx`, `ui/FamilyBundleBillingView.tsx` (+3) | `domain/billingInvoicingEngine.ts` | `domain/billingInvoicingEngine.test.ts`, `ui/familyBundleDomain.test.ts` |
| `booking` | 예약 | `pages/ScheduleCalendarPage.tsx`, `ui/BookingCalendarView.tsx` (+15) | `domain/bookingLogic.ts`, `domain/bookingRooms.ts` (+7) | `domain/bookingLogic.test.ts`, `domain/bookingRooms.test.ts` (+9) |
| `certificate_issuance` | 증명서·수료증 채번 및 위변조 검증 대장 | `components/CertificateListPage.tsx` | `domain/certificateEngine.ts` | `domain/certificateEngine.test.ts` |
| `change_management` | 공정/사양 4M 변경관리 (ECN/ECO) | `ui/ChangeManagementView.tsx` | `domain/changeManagementEngine.ts` | `domain/changeManagementEngine.test.ts` |
| `coatroom_baggage` | 외투 및 단기 수하물 보관 번호표 대장 | `components/CoatroomListPage.tsx` | `domain/coatroomEngine.ts` | `domain/coatroomEngine.test.ts` |
| `commerce` | 판매 | `ui/CommerceCatalogSalesView.tsx`, `ui/NewSaleModal.tsx` (+13) | `infrastructure/commerceStorage.ts` | `catalog/productBulkImportEngine.test.ts`, `facade/commerceBarrel.test.ts` (+9) |
| `commission_payroll` | 프리랜서·인센티브 정산 | `components/CommissionPayrollManagementView.tsx`, `ui/InstructorCommissionSettlementView.tsx` (+1) | `domain/commissionPayrollEngine.ts` | `domain/commissionPayrollEngine.test.ts` |
| `consultation` | 상담 | `components/ConsultationRecordModal.tsx`, `components/ConsultationRecordsView.tsx` | - | `utils/consultationStudentMapper.test.ts` |
| `consultation_crm` | 상담일지·고객CRM | `ui/ConsultationHubView.tsx`, `ui/ConsultationTodaySection.tsx` (+4) | `domain/consultationCrmEngine.ts` | `domain/consultationCrmEngine.test.ts` |
| `consumable_dispenser` | 사내 소모품 자율 불출 및 부서별 비용 배부 | `components/ConsumableDispenserListPage.tsx` | `domain/consumableDispenserEngine.ts` | `domain/consumableDispenserEngine.test.ts` |
| `credit_wallet` | 선불충전·포인트 | - | `domain/creditWalletEngine.ts`, `infrastructure/creditWalletStorage.ts` (+1) | `domain/creditWalletEngine.test.ts`, `services/creditWalletIdempotency.local.test.ts` (+1) |
| `curriculum_progress` | 학습진도·성장리포트 | `components/CurriculumProgressManagementView.tsx`, `ui/CurriculumEducationView.tsx` | `domain/curriculumProgressEngine.ts` | `domain/curriculumProgressEngine.test.ts` |
| `custom_order_craft` | 주문 제작 맞춤 사양서 및 단계별 공정 트래커 | `components/CustomOrderListPage.tsx` | `domain/customOrderEngine.ts` | `domain/customOrderEngine.test.ts` |
| `customer_blacklist_guard` | 악성 민원 및 출입제한 통제 | `components/BlacklistGuardListPage.tsx` | `domain/blacklistGuardEngine.ts` | `domain/blacklistGuardEngine.test.ts` |
| `daily_care_report` | 돌봄/활동 일일 알림장 & 타임라인 피드 | `ui/DailyCareReportView.tsx` | `domain/dailyCareReportEngine.ts` | `domain/dailyCareReportEngine.test.ts` |
| `daily_pos_reconciliation` | 일일 현금 시재금 마감 및 금고 실사 | `components/PosReconciliationListPage.tsx` | `domain/posReconciliationEngine.ts` | `domain/posReconciliationEngine.test.ts` |
| `deposit_escrow` | 예약보증금·노쇼방지 | `components/DepositEscrowManagementView.tsx` | `domain/depositEscrowEngine.ts` | `domain/depositEscrowEngine.test.ts` |
| `diet_body_log` | 식단·체성분다이어리 | `components/DietBodyLogManagementView.tsx` | `domain/dietBodyLogEngine.ts` | `domain/dietBodyLogEngine.test.ts` |
| `digital_contract` | 전자계약·환불동의 | `components/DigitalContractManagementView.tsx` | `domain/digitalContractEngine.ts` | `domain/digitalContractEngine.test.ts` |
| `digital_guestbook` | 오프라인 내방객 전자 방명록 & 마케팅 동의기 | `ui/DigitalGuestbookView.tsx` | `domain/digitalGuestbookEngine.ts` | `domain/digitalGuestbookEngine.test.ts` |
| `emergency_alert_broadcast` | 긴급 휴원·재난 공지 & 모바일 수신확인 대장 | `ui/EmergencyAlertBroadcastView.tsx` | `domain/emergencyAlertEngine.ts` | `domain/emergencyAlertEngine.test.ts` |
| `entry_pass_ticket` | 모바일 일일 입장권 & 0원 W3C SVG QR 티켓 검표기 | `ui/EntryPassTicketView.tsx` | `domain/entryPassTicketEngine.ts` | `domain/entryPassTicketEngine.test.ts` |
| `equipment_lifecycle` | 장비수명·유지보수 | `components/EquipmentLifecycleManagementView.tsx` | `domain/equipmentLifecycleEngine.ts` | `domain/equipmentLifecycleEngine.test.ts` |
| `event_contest_hub` | 원내 발표회·대회 참가 접수 및 큐시트/심사 엔진 | `ui/EventContestHubView.tsx`, `ui/EventManagementView.tsx` (+3) | `domain/eventContestEngine.ts` | `domain/eventContestEngine.test.ts`, `ui/eventQuickBoardHelpers.test.ts` |
| `exam_grade_analytics` | 단원평가·성적분석 | `components/ExamGradeAnalyticsManagementView.tsx` | `domain/examGradeAnalyticsEngine.ts` | `domain/examGradeAnalyticsEngine.test.ts` |
| `exhibition_art_curation` | 원내 작품 전시·아트 렌탈 및 캡션 대장 | `components/ExhibitionCurationListPage.tsx` | `domain/exhibitionCurationEngine.ts` | `domain/exhibitionCurationEngine.test.ts` |
| `facility_incident_report` | 시설 안전사고·파손 경위서 & 보험 대장 | `ui/FacilityIncidentReportView.tsx` | `domain/incidentReportEngine.ts` | `domain/incidentReportEngine.test.ts` |
| `feedbacks` | 현장 소통 및 인수인계 | `ui/FeedbacksAndHandoverView.tsx` | `domain/handoverEngine.ts` | `domain/handoverEngine.test.ts` |
| `field_dispatch` | 출장 및 방문 파견 관리 | `components/DispatchListPage.tsx` | `domain/dispatchEngine.ts` | `domain/dispatchEngine.test.ts` |
| `hygiene_haccp_log` | 주방위생·보건증 | `components/HygieneHaccpLogView.tsx` | `domain/hygieneHaccpLogEngine.ts` | `domain/hygieneHaccpLogEngine.test.ts` |
| `instructor_match` | 강사·담당자 배정 | `ui/InstructorMatchManagementView.tsx`, `ui/InstructorPrintableLeaflet.tsx` (+1) | `domain/instructorMatchEngine.ts` | `domain/instructorMatchEngine.test.ts` |
| `intake_assessment` | 사전 문진표 & 첫 방문 고객 맞춤 진단서 | `ui/IntakeAssessmentView.tsx` | `domain/intakeAssessmentEngine.ts` | `domain/intakeAssessmentEngine.test.ts` |
| `inventory` | 재고·자재 | `components/BarcodeLabelPrintModal.tsx`, `components/BarcodeQrSvg.tsx` (+3) | `domain/inventoryEngine.ts` | `domain/inventoryEngine.test.ts`, `hooks/useBarcodeScanner.test.ts` |
| `key_access_control` | 물리 열쇠 대여 및 도어락 비밀번호 교체 대장 | `components/KeyAccessListPage.tsx` | `domain/keyAccessEngine.ts` | `domain/keyAccessEngine.test.ts` |
| `kiosk_staff_call` | 스마트호출·벨보드 | `components/KioskStaffCallView.tsx` | `domain/kioskStaffCallEngine.ts` | `domain/kioskStaffCallEngine.test.ts` |
| `learning_journal` | 수업 일지 및 성장 알림장 | `ui/LearningJournalFeedView.tsx` | `domain/learningJournalEngine.ts` | `domain/learningJournalEngine.test.ts` |
| `ledger_simple` | 간이장부·시재마감 | `ui/LedgerClosingView.tsx` | `domain/ledgerSimpleEngine.ts`, `infrastructure/ledgerClosingRepository.ts` | `domain/ledgerSimpleEngine.test.ts` |
| `level_assessment` | 정기 승급 심사 및 모바일 합격증 | `ui/LevelAssessmentView.tsx` | `domain/levelAssessmentEngine.ts` | `domain/levelAssessmentEngine.test.ts` |
| `locker` | 락커·사물함 | `ui/LockerManagementView.tsx` | `domain/lockerEngine.ts`, `services/lockerService.ts` | `domain/lockerEngine.test.ts`, `services/lockerService.test.ts` |
| `locker_emergency_override` | 사물함 비상 개방 입회 서약 및 감사 로그 | `components/LockerOverrideListPage.tsx` | `domain/lockerOverrideEngine.ts` | `domain/lockerOverrideEngine.test.ts` |
| `lost_card_rfid` | RF/NFC 출입카드 및 바코드 실물 발급 대장 | `components/LostCardListPage.tsx` | `domain/lostCardEngine.ts` | `domain/lostCardEngine.test.ts` |
| `lost_found` | 시설 분실물 보관 | `components/LostFoundManagementView.tsx` | `domain/lostFoundEngine.ts` | `domain/lostFoundEngine.test.ts` |
| `loyalty_stamp` | 전자스탬프·칭찬도장 | `components/LoyaltyStampView.tsx` | `domain/loyaltyStampEngine.ts`, `domain/loyaltyStampTemplate.ts` | `domain/loyaltyStampEngine.test.ts`, `domain/loyaltyStampTemplate.test.ts` |
| `maintenance_checklist` | 시설점검·루틴 | `ui/MaintenanceChecklistManagementView.tsx` | `domain/maintenanceChecklistEngine.ts` | `domain/maintenanceChecklistEngine.test.ts` |
| `makeup_lesson_pass` | 결석 보강 티켓 & 보강 슬롯 매칭 엔진 | `components/IssueMakeupTokenModal.tsx`, `ui/MakeupLessonPassView.tsx` (+1) | `domain/makeupLessonEngine.ts`, `infrastructure/makeupLessonStorage.ts` | `components/IssueMakeupTokenModal.test.ts`, `domain/makeupLessonEngine.test.ts` (+1) |
| `meal_survey` | 식수인원 조사 | `ui/MealSurveyAccessGate.tsx`, `ui/MealSurveyManagePage.tsx` (+2) | `domain/mealSurveyEngine.ts` | `domain/mealSurveyEngine.test.ts` |
| `membership_referral_tree` | 패밀리·형제할인 | `components/MembershipReferralTreeView.tsx` | `domain/membershipReferralTreeEngine.ts`, `services/membershipReferralService.ts` | `domain/membershipReferralTreeEngine.test.ts` |
| `mentor_mentee_match` | 수강생 선후배 멘토링 매칭 및 활동 평가 대장 | `components/MentorMenteeListPage.tsx` | `domain/mentorMenteeEngine.ts` | `domain/mentorMenteeEngine.test.ts` |
| `nps_survey_collector` | 모바일 만족도·NPS 설문 조사 및 피드백 분석기 | `ui/NpsSurveyCollectorView.tsx` | `domain/npsSurveyEngine.ts` | `domain/npsSurveyEngine.test.ts` |
| `package_split_billing` | 복합패키지·선수금 | `components/PackageSplitBillingManagementView.tsx` | `domain/packageSplitBillingEngine.ts` | `domain/packageSplitBillingEngine.test.ts` |
| `parent` | 보호자 포털 | - | `infrastructure/parentStorage.ts` | - |
| `parking_validator` | 고객 무료 주차 등록 & 상가 주차권 정산기 | `ui/ParkingValidatorView.tsx` | `domain/parkingValidatorEngine.ts` | `domain/parkingValidatorEngine.test.ts` |
| `passes` | 수강권·회원권 | `ui/PassesManagementView.tsx` | `domain/familyPassSharing.ts`, `domain/passHoldingEngine.ts` (+3) | `domain/familyPassSharing.test.ts`, `domain/passHoldingEngine.test.ts` (+6) |
| `petty_cash_expense` | 소액 현금 지출 증빙 및 영수증 실사 대장 | `components/PettyCashListPage.tsx` | `domain/pettyCashEngine.ts` | `domain/pettyCashEngine.test.ts` |
| `pickup_orders` | 사전예약·픽업칸반 | `components/PickupOrdersKanbanView.tsx` | `domain/pickupOrdersEngine.ts` | `domain/pickupOrdersEngine.test.ts` |
| `promotional_deal` | 기간 한정 특가 & 이벤트 스케줄러 | `components/PromotionFormModal.tsx`, `components/PromotionListPage.tsx` | `domain/promoEngine.ts`, `services/promotionalDealService.ts` | `domain/promoEngine.test.ts` |
| `quality_inspection` | 품질 검사 및 규격 판정 (QA/QC) | `ui/QualityInspectionManagementView.tsx` | `domain/qualityInspectionEngine.ts` | `domain/qualityInspectionEngine.test.ts` |
| `recipe_bom` | 레시피·BOM원가 | `components/RecipeBomManagementView.tsx` | `domain/recipeBomEngine.ts` | `domain/recipeBomEngine.test.ts` |
| `rental_equipment` | 기구·비품 대여 | `ui/RentalEquipmentManagementView.tsx` | `domain/rentalEquipmentEngine.ts` | `domain/rentalEquipmentEngine.test.ts` |
| `resources` | 자원 | `ui/ResourceApprovalInboxView.tsx`, `ui/ResourceMasterSettingsModal.tsx` (+3) | `domain/equipmentLogbookEngine.ts`, `infrastructure/resourcesStorage.ts` | `domain/equipmentLogbookEngine.test.ts`, `resourceCapability.test.ts` (+2) |
| `retention_marketing` | 자동리텐션마케팅 | `components/RetentionMarketingView.tsx` | `domain/retentionMarketingEngine.ts`, `services/retentionMarketingService.ts` | `domain/retentionMarketingEngine.test.ts` |
| `roster` | 명부 | `components/StudentBulkImportModal.tsx`, `components/StudentDetailModal.tsx` (+37) | `infrastructure/rosterStorage.ts` | `components/detail/ContextualStudentDetail.test.ts`, `components/detail/student360Helpers.test.ts` (+15) |
| `safety_consent` | 전자동의·안전서약 | `ui/SafetyConsentManagementView.tsx` | `domain/safetyConsentEngine.ts` | `domain/safetyConsentEngine.test.ts` |
| `scheduling` | 일정 | `availability/AvailabilitySettingsView.tsx`, `calendar/WorkplaceCalendarView.tsx` (+6) | `calendar/services/publicHolidayService.ts`, `domain/calendarConstraintEngine.ts` (+7) | `availability/availabilityCapability.test.ts`, `capacity/capacityCapability.test.ts` (+7) |
| `seat_room` | 공간·좌석 점유 | `ui/RoomBookingView.tsx`, `ui/RoomCalendarPanel.tsx` (+6) | `domain/seatRoomEngine.ts` | `domain/seatRoomEngine.test.ts`, `ui/roomLiveUtils.test.ts` |
| `seat_timer_billing` | 좌석타이머·초과과금 | `components/SeatTimerBillingView.tsx` | `domain/seatTimerBillingEngine.ts` | `domain/seatTimerBillingEngine.test.ts` |
| `service_warranty_claim` | 시술·서비스 하자 무상보증(A/S) 및 리터치 대장 | `components/WarrantyClaimListPage.tsx` | `domain/warrantyClaimEngine.ts` | `domain/warrantyClaimEngine.test.ts` |
| `shift_schedule` | 근무표·알바정산 | `ui/ShiftScheduleManagementView.tsx` | `domain/shiftScheduleEngine.ts` | `domain/shiftScheduleEngine.test.ts` |
| `shuttle_dispatch` | 사내 통근 셔틀·고정 명부 | `ui/ShuttleAccessGate.tsx`, `ui/ShuttleRegisterView.tsx` (+2) | `domain/shuttleRosterEngine.ts` | `domain/shuttleRosterEngine.test.ts` |
| `simple_pl_cashflow` | 매장 간이 손익계산서 & 현금흐름 예측기 | `components/SimplePlCashflowListPage.tsx` | `domain/simplePlCashflowEngine.ts` | `domain/simplePlCashflowEngine.test.ts` |
| `sound_broadcast_schedule` | 원내 시보·안내방송 타임테이블 스케줄러 | `components/SoundBroadcastListPage.tsx` | `domain/soundBroadcastEngine.ts` | `domain/soundBroadcastEngine.test.ts` |
| `space_turnaround` | 공간 턴어라운드 및 정비 버퍼 | `ui/SpaceTurnaroundView.tsx` | `domain/spaceTurnaroundEngine.ts`, `domain/turnaroundEngine.ts` | `domain/spaceTurnaroundEngine.test.ts`, `domain/turnaroundEngine.test.ts` |
| `study_group_study_hall` | 자율 스터디 그룹 결성 및 출석 보증금 정산 | `components/StudyGroupListPage.tsx` | `domain/studyGroupEngine.ts` | `domain/studyGroupEngine.test.ts` |
| `substitute_dispatch` | 강사·직원 대진/대강 긴급 호출 및 승인 마켓 | `ui/SubstituteDispatchView.tsx` | `domain/substituteDispatchEngine.ts` | `domain/substituteDispatchEngine.test.ts` |
| `supply_restock` | 소모품 안전재고 및 간이 발주서 | `ui/ProcurementPipelineView.tsx`, `ui/ProcurementVettingQueueView.tsx` (+4) | `domain/procurementPipelineEngine.ts`, `domain/supplyRestockEngine.ts` | `domain/procurementPipelineEngine.test.ts`, `domain/supplyRestockEngine.test.ts` |
| `table_order_kds` | 주방KDS·테이블주문 | `components/KitchenDisplaySystemView.tsx` | `domain/tableOrderKdsEngine.ts` | `domain/tableOrderKdsEngine.test.ts` |
| `task_pipeline` | 작업공정·수리파이프라인 | `ui/TaskPipelineKanbanView.tsx` | `domain/taskPipelineEngine.ts` | `domain/taskPipelineEngine.test.ts` |
| `transport` | 차량 | `ShuttleRideRequestView.tsx` | `infrastructure/transportStorage.ts` | - |
| `treatment_chart` | 시술·케어히스토리 | `ui/TreatmentChartManagementView.tsx` | `domain/treatmentChartEngine.ts` | `domain/treatmentChartEngine.test.ts` |
| `treatment_portfolio` | 스타일북·업셀링 | `components/TreatmentPortfolioView.tsx` | `domain/treatmentPortfolioEngine.ts` | `domain/treatmentPortfolioEngine.test.ts` |
| `trial_funnel` | 체험 및 상담 파이프라인 | `ui/TrialFunnelKanbanView.tsx` | `domain/trialFunnelEngine.ts` | `domain/trialFunnelEngine.test.ts` |
| `uniform_safety_gear` | 유니폼 및 보호구 사이즈별 지급·회수 대장 | `components/UniformGearListPage.tsx` | `domain/uniformGearEngine.ts` | `domain/uniformGearEngine.test.ts` |
| `valet_key_custody` | 차량 키 및 발렛 입출차 보관 대장 | `components/ValetKeyListPage.tsx` | `domain/valetKeyEngine.ts` | `domain/valetKeyEngine.test.ts` |
| `vehicle_shuttle` | 안심통학·셔틀관제 | `components/VehicleShuttleManagementView.tsx` | `domain/vehicleShuttleEngine.ts`, `services/vehicleShuttleService.ts` | `domain/vehicleShuttleEngine.test.ts` |
| `vendor_ap_invoice` | 공급처·매입세무 | `components/VendorApInvoiceView.tsx` | `domain/vendorApInvoiceEngine.ts` | `domain/vendorApInvoiceEngine.test.ts` |
| `vip_concierge_preference` | VIP 고객 성향·알러지·의전 노트 대장 | `components/VipConciergeListPage.tsx` | `domain/vipConciergeEngine.ts` | `domain/vipConciergeEngine.test.ts` |
| `volunteer_activity` | 사내 봉사활동 모집 | `ui/VolunteerAccessGate.tsx`, `ui/VolunteerListView.tsx` (+1) | `domain/volunteerActivityEngine.ts` | `domain/volunteerActivityEngine.test.ts` |
| `waitlist_queue` | 시간표/수업 마감 취소 대기열 FIFO | `components/WaitlistPage.tsx` | `domain/waitlistEngine.ts` | `domain/waitlistEngine.test.ts` |
| `waitlist_turn_queue` | 현장 순번대기·호출보드 | `components/WaitlistTurnQueueView.tsx` | `domain/waitlistTurnQueueEngine.ts` | `domain/waitlistTurnQueueEngine.test.ts` |
| `work_attendance_payroll` | 직원근태·급여명세 | `components/WorkAttendancePayrollView.tsx` | `domain/humanCapitalKpiEngine.ts`, `domain/workAttendancePayrollEngine.ts` | `domain/humanCapitalKpiEngine.test.ts`, `domain/workAttendancePayrollEngine.test.ts` |
| `work_order_kanban` | 작업지시·공임견적 | `components/WorkOrderKanbanView.tsx` | `domain/workOrderKanbanEngine.ts` | `domain/workOrderKanbanEngine.test.ts` |
| `workplace_policy` | 매장 내규·사규 관리 | `ui/WorkplacePolicyManagementView.tsx` | `domain/policyEngine.ts` | `domain/policyEngine.test.ts` |
