/**
 * Capability Module Bundles (61 Atomic Bundles)
 * Extracted from presetRegistry.ts for modularity.
 */
/**
 * Multi-vertical Industry Preset Registry & Capability Registry (Composition Layer)
 *
 * 3怨꾩링 ?꾧꺽 遺꾨━ ?먯튃:
 * 1. Core: ?몄쬆, ?뚮꼳??寃⑸━, ?뺤옣 ?명꽣?섏씠??(媛쒕퀎 Capability瑜?紐⑤쫫)
 * 2. Capability: ?낅┰ ?낅Т ?곸뿭, ?낆쥌 以묐┰???ъ궗???꾨찓??濡쒖쭅
 * 3. Preset (Composition): ?꾩슂??Capability? ?ㅼ젙??議고빀???낆쥌蹂??ъ뾽???꾨줈洹몃옩 援ъ꽦
 *
 * 媛?Capability???낅┰?곸쑝濡?setupSchema? resources瑜??뚯쑀?섎ŉ,
 * ?꾨━???덉씠?닿? ?대? ?좎뼵?곸쑝濡?臾띠뼱 ?좏뵆由ъ??댁뀡???쒓났?쒕떎.
 */

import type {
  BundledPresetCapabilityId,
  CapabilityModuleBundle,
  IndustryPresetDefinition,
  PresetCapabilityId,
} from '@/core/presets/types';
import { registerCapabilityBundles } from '@/core/presets/presetAssembler';
import { registerPresetResolver } from '@/core/presets/presetResolver';

// 湲곗〈 5? 湲곕뒫 ?ㅽ궎留?& 由ъ냼??
import { attendanceSetupSchema } from '@/capabilities/attendance/setupSchema';
import { attendanceResources } from '@/capabilities/attendance/resources';
import { bookingSetupSchema } from '@/capabilities/booking/setupSchema';
import { bookingResources } from '@/capabilities/booking/resources';
import { passesSetupSchema } from '@/capabilities/passes/setupSchema';
import { passesResources } from '@/capabilities/passes/resources';
import { lockerSetupSchema } from '@/capabilities/locker/setupSchema';
import { lockerResources } from '@/capabilities/locker/resources';
import { inventorySetupSchema } from '@/capabilities/inventory/setupSchema';
import { inventoryResources } from '@/capabilities/inventory/resources';

// ?좉퇋 12醫?Capability ?ㅽ궎留?& 由ъ냼??
import { seatRoomSetupSchema } from '@/capabilities/seat_room/setupSchema';
import { seatRoomResources } from '@/capabilities/seat_room/resources';
import { rentalEquipmentSetupSchema } from '@/capabilities/rental_equipment/setupSchema';
import { rentalEquipmentResources } from '@/capabilities/rental_equipment/resources';
import { maintenanceChecklistSetupSchema } from '@/capabilities/maintenance_checklist/setupSchema';
import { maintenanceChecklistResources } from '@/capabilities/maintenance_checklist/resources';
import { instructorMatchSetupSchema } from '@/capabilities/instructor_match/setupSchema';
import { instructorMatchResources } from '@/capabilities/instructor_match/resources';
import { shiftScheduleSetupSchema } from '@/capabilities/shift_schedule/setupSchema';
import { shiftScheduleResources } from '@/capabilities/shift_schedule/resources';
import { taskPipelineSetupSchema } from '@/capabilities/task_pipeline/setupSchema';
import { taskPipelineResources } from '@/capabilities/task_pipeline/resources';
import { billingInvoicingSetupSchema } from '@/capabilities/billing_invoicing/setupSchema';
import { billingInvoicingResources } from '@/capabilities/billing_invoicing/resources';
import { ledgerSimpleSetupSchema } from '@/capabilities/ledger_simple/setupSchema';
import { ledgerSimpleResources } from '@/capabilities/ledger_simple/resources';
import { creditWalletSetupSchema } from '@/capabilities/credit_wallet/setupSchema';
import { creditWalletResources } from '@/capabilities/credit_wallet/resources';
import { consultationCrmSetupSchema } from '@/capabilities/consultation_crm/setupSchema';
import { consultationCrmResources } from '@/capabilities/consultation_crm/resources';
import { treatmentChartSetupSchema } from '@/capabilities/treatment_chart/setupSchema';
import { treatmentChartResources } from '@/capabilities/treatment_chart/resources';
import { safetyConsentSetupSchema } from '@/capabilities/safety_consent/setupSchema';
import { safetyConsentResources } from '@/capabilities/safety_consent/resources';
import { curriculumProgressSetupSchema } from '@/capabilities/curriculum_progress/setupSchema';
import { curriculumProgressResources } from '@/capabilities/curriculum_progress/resources';
import { retentionMarketingSetupSchema } from '@/capabilities/retention_marketing/setupSchema';
import { retentionMarketingResources } from '@/capabilities/retention_marketing/resources';
import { tableOrderKdsSetupSchema } from '@/capabilities/table_order_kds/setupSchema';
import { tableOrderKdsResources } from '@/capabilities/table_order_kds/resources';
import { dietBodyLogSetupSchema } from '@/capabilities/diet_body_log/setupSchema';
import { dietBodyLogResources } from '@/capabilities/diet_body_log/resources';
import { vehicleShuttleSetupSchema } from '@/capabilities/vehicle_shuttle/setupSchema';
import { vehicleShuttleResources } from '@/capabilities/vehicle_shuttle/resources';
import { shuttleDispatchSetupSchema } from '@/capabilities/shuttle_dispatch/setupSchema';
import { shuttleDispatchResources } from '@/capabilities/shuttle_dispatch/resources';
import { volunteerActivitySetupSchema } from '@/capabilities/volunteer_activity/setupSchema';
import { volunteerActivityResources } from '@/capabilities/volunteer_activity/resources';
import { mealSurveySetupSchema } from '@/capabilities/meal_survey/setupSchema';
import { mealSurveyResources } from '@/capabilities/meal_survey/resources';
import { commissionPayrollSetupSchema } from '@/capabilities/commission_payroll/setupSchema';
import { commissionPayrollResources } from '@/capabilities/commission_payroll/resources';
import { lostFoundSetupSchema } from '@/capabilities/lost_found/setupSchema';
import { lostFoundResources } from '@/capabilities/lost_found/resources';
import { recipeBomSetupSchema } from '@/capabilities/recipe_bom/setupSchema';
import { recipeBomResources } from '@/capabilities/recipe_bom/resources';
import { digitalContractSetupSchema } from '@/capabilities/digital_contract/setupSchema';
import { digitalContractResources } from '@/capabilities/digital_contract/resources';
import { seatTimerBillingSetupSchema } from '@/capabilities/seat_timer_billing/setupSchema';
import { seatTimerBillingResources } from '@/capabilities/seat_timer_billing/resources';
import { treatmentPortfolioSetupSchema } from '@/capabilities/treatment_portfolio/setupSchema';
import { treatmentPortfolioResources } from '@/capabilities/treatment_portfolio/resources';
import { workOrderKanbanSetupSchema } from '@/capabilities/work_order_kanban/setupSchema';
import { workOrderKanbanResources } from '@/capabilities/work_order_kanban/resources';
import { waitlistTurnQueueSetupSchema } from '@/capabilities/waitlist_turn_queue/setupSchema';
import { waitlistTurnQueueResources } from '@/capabilities/waitlist_turn_queue/resources';
import { depositEscrowSetupSchema } from '@/capabilities/deposit_escrow/setupSchema';
import { depositEscrowResources } from '@/capabilities/deposit_escrow/resources';
import { equipmentLifecycleSetupSchema } from '@/capabilities/equipment_lifecycle/setupSchema';
import { equipmentLifecycleResources } from '@/capabilities/equipment_lifecycle/resources';
import { packageSplitBillingSetupSchema } from '@/capabilities/package_split_billing/setupSchema';
import { packageSplitBillingResources } from '@/capabilities/package_split_billing/resources';
import { examGradeAnalyticsSetupSchema } from '@/capabilities/exam_grade_analytics/setupSchema';
import { examGradeAnalyticsResources } from '@/capabilities/exam_grade_analytics/resources';
import { kioskStaffCallSetupSchema } from '@/capabilities/kiosk_staff_call/setupSchema';
import { kioskStaffCallResources } from '@/capabilities/kiosk_staff_call/resources';
import { membershipReferralTreeSetupSchema } from '@/capabilities/membership_referral_tree/setupSchema';
import { membershipReferralTreeResources } from '@/capabilities/membership_referral_tree/resources';
import { hygieneHaccpLogSetupSchema } from '@/capabilities/hygiene_haccp_log/setupSchema';
import { hygieneHaccpLogResources } from '@/capabilities/hygiene_haccp_log/resources';
import { vendorApInvoiceSetupSchema } from '@/capabilities/vendor_ap_invoice/setupSchema';
import { vendorApInvoiceResources } from '@/capabilities/vendor_ap_invoice/resources';
import { workAttendancePayrollSetupSchema } from '@/capabilities/work_attendance_payroll/setupSchema';
import { workAttendancePayrollResources } from '@/capabilities/work_attendance_payroll/resources';
import { pickupOrdersSetupSchema } from '@/capabilities/pickup_orders/setupSchema';
import { pickupOrdersResources } from '@/capabilities/pickup_orders/resources';
import { loyaltyStampSetupSchema } from '@/capabilities/loyalty_stamp/setupSchema';
import { loyaltyStampResources } from '@/capabilities/loyalty_stamp/resources';
import { workplacePolicySetupSchema } from '@/capabilities/workplace_policy/setupSchema';
import { workplacePolicyResources } from '@/capabilities/workplace_policy/resources';
import { feedbacksSetupSchema } from '@/capabilities/feedbacks/setupSchema';
import { feedbacksResources } from '@/capabilities/feedbacks/resources';
import { trial_funnelSetupSchema } from '@/capabilities/trial_funnel/setupSchema';
import { trial_funnelResources } from '@/capabilities/trial_funnel/resources';
import { learning_journalSetupSchema } from '@/capabilities/learning_journal/setupSchema';
import { learning_journalResources } from '@/capabilities/learning_journal/resources';
import { level_assessmentSetupSchema } from '@/capabilities/level_assessment/setupSchema';
import { level_assessmentResources } from '@/capabilities/level_assessment/resources';
import { space_turnaroundSetupSchema } from '@/capabilities/space_turnaround/setupSchema';
import { space_turnaroundResources } from '@/capabilities/space_turnaround/resources';
import { supply_restockSetupSchema } from '@/capabilities/supply_restock/setupSchema';
import { supply_restockResources } from '@/capabilities/supply_restock/resources';
import { makeupLessonPassSetupSchema } from '@/capabilities/makeup_lesson_pass/setupSchema';
import { makeupLessonPassResources } from '@/capabilities/makeup_lesson_pass/resources';
import { intakeAssessmentSetupSchema } from '@/capabilities/intake_assessment/setupSchema';
import { intakeAssessmentResources } from '@/capabilities/intake_assessment/resources';
import { dailyCareReportSetupSchema } from '@/capabilities/daily_care_report/setupSchema';
import { dailyCareReportResources } from '@/capabilities/daily_care_report/resources';
import { substituteDispatchSetupSchema } from '@/capabilities/substitute_dispatch/setupSchema';
import { substituteDispatchResources } from '@/capabilities/substitute_dispatch/resources';
import { entryPassTicketSetupSchema } from '@/capabilities/entry_pass_ticket/setupSchema';
import { entryPassTicketResources } from '@/capabilities/entry_pass_ticket/resources';
import { eventContestHubSetupSchema } from '@/capabilities/event_contest_hub/setupSchema';
import { eventContestHubResources } from '@/capabilities/event_contest_hub/resources';
import { facilityIncidentReportSetupSchema } from '@/capabilities/facility_incident_report/setupSchema';
import { facilityIncidentReportResources } from '@/capabilities/facility_incident_report/resources';
import { npsSurveyCollectorSetupSchema } from '@/capabilities/nps_survey_collector/setupSchema';
import { npsSurveyCollectorResources } from '@/capabilities/nps_survey_collector/resources';
import { achievementQuestBadgeSetupSchema } from '@/capabilities/achievement_quest_badge/setupSchema';
import { achievementQuestBadgeResources } from '@/capabilities/achievement_quest_badge/resources';
import { parkingValidatorSetupSchema } from '@/capabilities/parking_validator/setupSchema';
import { parkingValidatorResources } from '@/capabilities/parking_validator/resources';
import { emergencyAlertBroadcastSetupSchema } from '@/capabilities/emergency_alert_broadcast/setupSchema';
import { emergencyAlertBroadcastResources } from '@/capabilities/emergency_alert_broadcast/resources';
import { digitalGuestbookSetupSchema } from '@/capabilities/digital_guestbook/setupSchema';
import { digitalGuestbookResources } from '@/capabilities/digital_guestbook/resources';
import { approvalWorkflowSetupSchema } from '@/capabilities/approval_workflow/setupSchema';
import { approvalWorkflowResources } from '@/capabilities/approval_workflow/resources';
import { qualityInspectionSetupSchema } from '@/capabilities/quality_inspection/setupSchema';
import { qualityInspectionResources } from '@/capabilities/quality_inspection/resources';
import { changeManagementSetupSchema } from '@/capabilities/change_management/setupSchema';
import { changeManagementResources } from '@/capabilities/change_management/resources';
import { promotionalDealSetupSchema } from '@/capabilities/promotional_deal/setupSchema';
import { promotionalDealResources } from '@/capabilities/promotional_deal/resources';

// 30媛??몃? ?곕룞 ?녿뒗 ?낅┰ ?좉퇋 Capability ?ㅽ궎留?& 由ъ냼??
import { dailyPosReconciliationSetupSchema } from '@/capabilities/daily_pos_reconciliation/setupSchema';
import { dailyPosReconciliationResources } from '@/capabilities/daily_pos_reconciliation/resources';
import { lostCardRfidSetupSchema } from '@/capabilities/lost_card_rfid/setupSchema';
import { lostCardRfidResources } from '@/capabilities/lost_card_rfid/resources';
import { valetKeyCustodySetupSchema } from '@/capabilities/valet_key_custody/setupSchema';
import { valetKeyCustodyResources } from '@/capabilities/valet_key_custody/resources';
import { coatroomBaggageSetupSchema } from '@/capabilities/coatroom_baggage/setupSchema';
import { coatroomBaggageResources } from '@/capabilities/coatroom_baggage/resources';
import { lockerEmergencyOverrideSetupSchema } from '@/capabilities/locker_emergency_override/setupSchema';
import { lockerEmergencyOverrideResources } from '@/capabilities/locker_emergency_override/resources';
import { soundBroadcastScheduleSetupSchema } from '@/capabilities/sound_broadcast_schedule/setupSchema';
import { soundBroadcastScheduleResources } from '@/capabilities/sound_broadcast_schedule/resources';
import { certificateIssuanceSetupSchema } from '@/capabilities/certificate_issuance/setupSchema';
import { certificateIssuanceResources } from '@/capabilities/certificate_issuance/resources';
import { customerBlacklistGuardSetupSchema } from '@/capabilities/customer_blacklist_guard/setupSchema';
import { customerBlacklistGuardResources } from '@/capabilities/customer_blacklist_guard/resources';
import { keyAccessControlSetupSchema } from '@/capabilities/key_access_control/setupSchema';
import { keyAccessControlResources } from '@/capabilities/key_access_control/resources';
import { consumableDispenserSetupSchema } from '@/capabilities/consumable_dispenser/setupSchema';
import { consumableDispenserResources } from '@/capabilities/consumable_dispenser/resources';
import { uniformSafetyGearSetupSchema } from '@/capabilities/uniform_safety_gear/setupSchema';
import { uniformSafetyGearResources } from '@/capabilities/uniform_safety_gear/resources';
import { pettyCashExpenseSetupSchema } from '@/capabilities/petty_cash_expense/setupSchema';
import { pettyCashExpenseResources } from '@/capabilities/petty_cash_expense/resources';
import { serviceWarrantyClaimSetupSchema } from '@/capabilities/service_warranty_claim/setupSchema';
import { serviceWarrantyClaimResources } from '@/capabilities/service_warranty_claim/resources';
import { customOrderCraftSetupSchema } from '@/capabilities/custom_order_craft/setupSchema';
import { customOrderCraftResources } from '@/capabilities/custom_order_craft/resources';
import { exhibitionArtCurationSetupSchema } from '@/capabilities/exhibition_art_curation/setupSchema';
import { exhibitionArtCurationResources } from '@/capabilities/exhibition_art_curation/resources';
import { vipConciergePreferenceSetupSchema } from '@/capabilities/vip_concierge_preference/setupSchema';
import { vipConciergePreferenceResources } from '@/capabilities/vip_concierge_preference/resources';
import { studyGroupStudyHallSetupSchema } from '@/capabilities/study_group_study_hall/setupSchema';
import { studyGroupStudyHallResources } from '@/capabilities/study_group_study_hall/resources';
import { mentorMenteeMatchSetupSchema } from '@/capabilities/mentor_mentee_match/setupSchema';
import { mentorMenteeMatchResources } from '@/capabilities/mentor_mentee_match/resources';

// ?꾨Ц ERP 踰ㅼ튂留덊궧 7? ?좉퇋 Capability
import { simplePlCashflowSetupSchema } from '@/capabilities/simple_pl_cashflow/setupSchema';
import { simplePlCashflowResources } from '@/capabilities/simple_pl_cashflow/resources';
import { fieldDispatchSetupSchema } from '@/capabilities/field_dispatch/setupSchema';
import { fieldDispatchResources } from '@/capabilities/field_dispatch/resources';
import { waitlistQueueSetupSchema } from '@/capabilities/waitlist_queue/setupSchema';
import { waitlistQueueResources } from '@/capabilities/waitlist_queue/resources';
import { babyFoodCoopSetupSchema } from '@/capabilities/baby_food_coop/setupSchema';
import { babyFoodCoopResources } from '@/capabilities/baby_food_coop/resources';


/**
 * ?꾨갑??17? ?먯옄??Capability 踰덈뱾 ?덉??ㅽ듃由?
 */
export const CAPABILITY_BUNDLES: Record<BundledPresetCapabilityId, CapabilityModuleBundle> = {
  // 湲곗〈 5? 湲곕뒫
  attendance: {
    capabilityId: 'attendance',
    setupSchema: attendanceSetupSchema,
    resources: attendanceResources,
  },
  passes: {
    capabilityId: 'passes',
    setupSchema: passesSetupSchema,
    resources: passesResources,
  },
  locker: {
    capabilityId: 'locker',
    setupSchema: lockerSetupSchema,
    resources: lockerResources,
  },
  booking: {
    capabilityId: 'booking',
    setupSchema: bookingSetupSchema,
    resources: bookingResources,
  },
  inventory: {
    capabilityId: 'inventory',
    setupSchema: inventorySetupSchema,
    resources: inventoryResources,
  },

  // 踰붿＜ A: 怨듦컙쨌?쒖꽕 ?먯쑀 諛??먯썝 ?쒗솚
  seat_room: {
    capabilityId: 'seat_room',
    setupSchema: seatRoomSetupSchema,
    resources: seatRoomResources,
  },
  rental_equipment: {
    capabilityId: 'rental_equipment',
    setupSchema: rentalEquipmentSetupSchema,
    resources: rentalEquipmentResources,
  },
  maintenance_checklist: {
    capabilityId: 'maintenance_checklist',
    setupSchema: maintenanceChecklistSetupSchema,
    resources: maintenanceChecklistResources,
  },

  // 踰붿＜ B: ?몃젰 諛곗젙 諛??묒뾽 怨듭젙
  instructor_match: {
    capabilityId: 'instructor_match',
    setupSchema: instructorMatchSetupSchema,
    resources: instructorMatchResources,
  },
  shift_schedule: {
    capabilityId: 'shift_schedule',
    setupSchema: shiftScheduleSetupSchema,
    resources: shiftScheduleResources,
  },
  task_pipeline: {
    capabilityId: 'task_pipeline',
    setupSchema: taskPipelineSetupSchema,
    resources: taskPipelineResources,
  },

  // 踰붿＜ C: ?뺢린 泥?뎄 諛?臾닿낵湲??먯옣
  billing_invoicing: {
    capabilityId: 'billing_invoicing',
    setupSchema: billingInvoicingSetupSchema,
    resources: billingInvoicingResources,
  },
  ledger_simple: {
    capabilityId: 'ledger_simple',
    setupSchema: ledgerSimpleSetupSchema,
    resources: ledgerSimpleResources,
  },
  credit_wallet: {
    capabilityId: 'credit_wallet',
    setupSchema: creditWalletSetupSchema,
    resources: creditWalletResources,
  },

  // 踰붿＜ D: 怨좉컼 留욎땄 ?대젰 & ?좊ː 愿由?
  consultation_crm: {
    capabilityId: 'consultation_crm',
    setupSchema: consultationCrmSetupSchema,
    resources: consultationCrmResources,
  },
  treatment_chart: {
    capabilityId: 'treatment_chart',
    setupSchema: treatmentChartSetupSchema,
    resources: treatmentChartResources,
  },
  safety_consent: {
    capabilityId: 'safety_consent',
    setupSchema: safetyConsentSetupSchema,
    resources: safetyConsentResources,
  },

  // 踰붿＜ E: 留욎땄 ?숈뒿 & ?깆옣 愿由?
  curriculum_progress: {
    capabilityId: 'curriculum_progress',
    setupSchema: curriculumProgressSetupSchema,
    resources: curriculumProgressResources,
  },

  // 踰붿＜ F: ?먮룞??CRM & 怨좉컼 由ы뀗??
  retention_marketing: {
    capabilityId: 'retention_marketing',
    setupSchema: retentionMarketingSetupSchema,
    resources: retentionMarketingResources,
  },

  // 踰붿＜ G: 鍮꾨?硫?二쇰Ц & 二쇰갑 怨듭젙 愿由?
  table_order_kds: {
    capabilityId: 'table_order_kds',
    setupSchema: tableOrderKdsSetupSchema,
    resources: tableOrderKdsResources,
  },

  // 踰붿＜ H: ?쇳듃?덉뒪 泥댄삎 & ?대룞 耳??
  diet_body_log: {
    capabilityId: 'diet_body_log',
    setupSchema: dietBodyLogSetupSchema,
    resources: dietBodyLogResources,
  },

  // 踰붿＜ I: ?듯븰 & 紐⑤퉴由ы떚 愿??
  vehicle_shuttle: {
    capabilityId: 'vehicle_shuttle',
    setupSchema: vehicleShuttleSetupSchema,
    resources: vehicleShuttleResources,
  },

  shuttle_dispatch: {
    capabilityId: 'shuttle_dispatch',
    setupSchema: shuttleDispatchSetupSchema,
    resources: shuttleDispatchResources,
  },
  volunteer_activity: {
    capabilityId: 'volunteer_activity',
    setupSchema: volunteerActivitySetupSchema,
    resources: volunteerActivityResources,
  },
  meal_survey: {
    capabilityId: 'meal_survey',
    setupSchema: mealSurveySetupSchema,
    resources: mealSurveyResources,
  },
  // 踰붿＜ J: ?꾨━?쒖꽌 & ?몄꽱?곕툕 ?뺤궛
  commission_payroll: {
    capabilityId: 'commission_payroll',
    setupSchema: commissionPayrollSetupSchema,
    resources: commissionPayrollResources,
  },

  // 踰붿＜ K: ?쒖꽕 遺꾩떎臾셋룹뒿?앸Ъ 蹂닿?
  lost_found: {
    capabilityId: 'lost_found',
    setupSchema: lostFoundSetupSchema,
    resources: lostFoundResources,
  },

  // 踰붿＜ L: ?덉떆??BOM & ?먭? ?뚮え
  recipe_bom: {
    capabilityId: 'recipe_bom',
    setupSchema: recipeBomSetupSchema,
    resources: recipeBomResources,
  },

  // 踰붿＜ M: ?꾩옄怨꾩빟 & ?섎텋 ?꾩빟湲?
  digital_contract: {
    capabilityId: 'digital_contract',
    setupSchema: digitalContractSetupSchema,
    resources: digitalContractResources,
  },

  // 踰붿＜ N: ?쒓컙??怨듦컙 ??대㉧ & 珥덇낵怨쇨툑
  seat_timer_billing: {
    capabilityId: 'seat_timer_billing',
    setupSchema: seatTimerBillingSetupSchema,
    resources: seatTimerBillingResources,
  },

  // 踰붿＜ O: ?쒖닠 ?ㅽ??쇰턿 & ?낆?留?
  treatment_portfolio: {
    capabilityId: 'treatment_portfolio',
    setupSchema: treatmentPortfolioSetupSchema,
    resources: treatmentPortfolioResources,
  },

  // 踰붿＜ P: ?뺣퉬 ?섎━ 怨듭젙 移몃컲 & 寃ъ쟻
  work_order_kanban: {
    capabilityId: 'work_order_kanban',
    setupSchema: workOrderKanbanSetupSchema,
    resources: workOrderKanbanResources,
  },

  // 踰붿＜ Q: ?꾩옣 ?쒕쾲 ?湲?& DID ?몄텧
  waitlist_turn_queue: {
    capabilityId: 'waitlist_turn_queue',
    setupSchema: waitlistTurnQueueSetupSchema,
    resources: waitlistTurnQueueResources,
  },

  // 踰붿＜ R: ?몄눥 諛⑹? 蹂댁쬆湲??먯뒪?щ줈
  deposit_escrow: {
    capabilityId: 'deposit_escrow',
    setupSchema: depositEscrowSetupSchema,
    resources: depositEscrowResources,
  },

  // 踰붿＜ S: ?λ퉬 ?섎챸 二쇨린 & 媛먭??곴컖
  equipment_lifecycle: {
    capabilityId: 'equipment_lifecycle',
    setupSchema: equipmentLifecycleSetupSchema,
    resources: equipmentLifecycleResources,
  },

  // 踰붿＜ T: 蹂듯빀 ?⑦궎吏 遺꾪븷 ?좎닔湲?
  package_split_billing: {
    capabilityId: 'package_split_billing',
    setupSchema: packageSplitBillingSetupSchema,
    resources: packageSplitBillingResources,
  },

  // 踰붿＜ U: ?⑥썝?됯? ?깆쟻 梨꾩젏 & 痍⑥빟??遺꾩꽍
  exam_grade_analytics: {
    capabilityId: 'exam_grade_analytics',
    setupSchema: examGradeAnalyticsSetupSchema,
    resources: examGradeAnalyticsResources,
  },

  // 踰붿＜ V: 醫뚯꽍/猷??ㅻ쭏???몄텧 & ?붿???踰⑤낫??
  kiosk_staff_call: {
    capabilityId: 'kiosk_staff_call',
    setupSchema: kioskStaffCallSetupSchema,
    resources: kioskStaffCallResources,
  },

  // 踰붿＜ W: ?⑤?由??곕룞 & 異붿쿇??由ъ썙??
  membership_referral_tree: {
    capabilityId: 'membership_referral_tree',
    setupSchema: membershipReferralTreeSetupSchema,
    resources: membershipReferralTreeResources,
  },

  // 踰붿＜ X: 二쇰갑 ?꾩깮 HACCP & 蹂닿굔利?留뚮즺
  hygiene_haccp_log: {
    capabilityId: 'hygiene_haccp_log',
    setupSchema: hygieneHaccpLogSetupSchema,
    resources: hygieneHaccpLogResources,
  },

  // 踰붿＜ Z: 怨듦툒泥??먯옣 & 留ㅼ엯 ?몃Т ?꾪몴
  vendor_ap_invoice: {
    capabilityId: 'vendor_ap_invoice',
    setupSchema: vendorApInvoiceSetupSchema,
    resources: vendorApInvoiceResources,
  },

  // 踰붿＜ AA: 吏곸썝 洹쇳깭 & 踰뺤젙 湲됱뿬紐낆꽭??
  work_attendance_payroll: {
    capabilityId: 'work_attendance_payroll',
    setupSchema: workAttendancePayrollSetupSchema,
    resources: workAttendancePayrollResources,
  },

  // 踰붿＜ AB: ?ъ쟾 ?덉빟 ?쎌뾽 移몃컲
  pickup_orders: {
    capabilityId: 'pickup_orders',
    setupSchema: pickupOrdersSetupSchema,
    resources: pickupOrdersResources,
  },

  // 踰붿＜ AC: 紐⑤컮???꾩옄 ?ㅽ꺃??/ 移?갔 ?ㅽ떚而?
  loyalty_stamp: {
    capabilityId: 'loyalty_stamp',
    setupSchema: loyaltyStampSetupSchema,
    resources: loyaltyStampResources,
  },

  // 踰붿＜ AD: 留ㅼ옣 ?닿퇋쨌?ш퇋 愿由?
  workplace_policy: {
    capabilityId: 'workplace_policy',
    setupSchema: workplacePolicySetupSchema,
    resources: workplacePolicyResources,
  },

  // 踰붿＜ AE: ?꾩옣 ?뚰넻 諛?援먮? ?몄닔?멸퀎
  feedbacks: {
    capabilityId: 'feedbacks',
    setupSchema: feedbacksSetupSchema,
    resources: feedbacksResources,
  },

  // 踰붿＜ AF: 臾대즺 泥댄뿕 諛??곷떞 由щ뱶 ?꾪솚 ?뚯씠?꾨씪??
  trial_funnel: {
    capabilityId: 'trial_funnel',
    setupSchema: trial_funnelSetupSchema,
    resources: trial_funnelResources,
  },

  // 踰붿＜ AG: ?섏뾽 ?쇱? 諛??숇?紐??뚮┝???쇰뱶
  learning_journal: {
    capabilityId: 'learning_journal',
    setupSchema: learning_journalSetupSchema,
    resources: learning_journalResources,
  },

  // 踰붿＜ AH: ?뺢린 ?밴툒 ?ъ궗 諛?紐⑤컮???⑷꺽利?
  level_assessment: {
    capabilityId: 'level_assessment',
    setupSchema: level_assessmentSetupSchema,
    resources: level_assessmentResources,
  },

  // 踰붿＜ AI: 怨듦컙 ?댁뼱?쇱슫??諛??뺣퉬 踰꾪띁
  space_turnaround: {
    capabilityId: 'space_turnaround',
    setupSchema: space_turnaroundSetupSchema,
    resources: space_turnaroundResources,
  },

  // 踰붿＜ AJ: ?뚮え???덉쟾?ш퀬 諛?媛꾩씠 諛쒖＜??
  supply_restock: {
    capabilityId: 'supply_restock',
    setupSchema: supply_restockSetupSchema,
    resources: supply_restockResources,
  },

  // 踰붿＜ AK: 寃곗꽍 蹂닿컯 ?곗폆 & 蹂닿컯 ?щ’ 留ㅼ묶
  makeup_lesson_pass: {
    capabilityId: 'makeup_lesson_pass',
    setupSchema: makeupLessonPassSetupSchema,
    resources: makeupLessonPassResources,
  },

  // 踰붿＜ AL: ?ъ쟾 臾몄쭊??& 留욎땄 吏꾨떒??
  intake_assessment: {
    capabilityId: 'intake_assessment',
    setupSchema: intakeAssessmentSetupSchema,
    resources: intakeAssessmentResources,
  },

  // 踰붿＜ AM: ?뚮큵/?쒕룞 ?쇱씪 ?뚮┝??& ??꾨씪???쇰뱶
  daily_care_report: {
    capabilityId: 'daily_care_report',
    setupSchema: dailyCareReportSetupSchema,
    resources: dailyCareReportResources,
  },

  // 踰붿＜ AN: 媛뺤궗 ?吏??媛?湲닿툒 ?몄텧
  substitute_dispatch: {
    capabilityId: 'substitute_dispatch',
    setupSchema: substituteDispatchSetupSchema,
    resources: substituteDispatchResources,
  },

  // 踰붿＜ AO: 紐⑤컮???쇱씪 ?낆옣沅?& QR 寃??
  entry_pass_ticket: {
    capabilityId: 'entry_pass_ticket',
    setupSchema: entryPassTicketSetupSchema,
    resources: entryPassTicketResources,
  },

  // 踰붿＜ AP: ?먮궡 諛쒗몴?뙿룸????먯떆???ъ궗
  event_contest_hub: {
    capabilityId: 'event_contest_hub',
    setupSchema: eventContestHubSetupSchema,
    resources: eventContestHubResources,
  },

  // 踰붿＜ AQ: ?쒖꽕 ?덉쟾?ш퀬쨌?뚯넀 寃쎌쐞??& 蹂댄뿕 ???
  facility_incident_report: {
    capabilityId: 'facility_incident_report',
    setupSchema: facilityIncidentReportSetupSchema,
    resources: facilityIncidentReportResources,
  },

  // 踰붿＜ AR: 紐⑤컮??留뚯”?꽷텻PS ?ㅻЦ 議곗궗 諛??쇰뱶諛?遺꾩꽍湲?
  nps_survey_collector: {
    capabilityId: 'nps_survey_collector',
    setupSchema: npsSurveyCollectorSetupSchema,
    resources: npsSurveyCollectorResources,
  },

  // 踰붿＜ AS: ?먯깮 ?깆랬 ?섏뒪??& 0??W3C SVG 諭껋? ?섏뿬 ?붿쭊
  achievement_quest_badge: {
    capabilityId: 'achievement_quest_badge',
    setupSchema: achievementQuestBadgeSetupSchema,
    resources: achievementQuestBadgeResources,
  },

  // 踰붿＜ AT: 怨좉컼 臾대즺 二쇱감 ?깅줉 & ?곴? 二쇱감沅??뺤궛湲?
  parking_validator: {
    capabilityId: 'parking_validator',
    setupSchema: parkingValidatorSetupSchema,
    resources: parkingValidatorResources,
  },

  // 踰붿＜ AU: 湲닿툒 ?댁썝쨌?щ궃 怨듭? & 紐⑤컮???섏떊?뺤씤 ???
  emergency_alert_broadcast: {
    capabilityId: 'emergency_alert_broadcast',
    setupSchema: emergencyAlertBroadcastSetupSchema,
    resources: emergencyAlertBroadcastResources,
  },

  // 踰붿＜ AV: ?ㅽ봽?쇱씤 ?대갑媛??꾩옄 諛⑸챸濡?& 留덉????숈쓽湲?
  digital_guestbook: {
    capabilityId: 'digital_guestbook',
    setupSchema: digitalGuestbookSetupSchema,
    resources: digitalGuestbookResources,
  },

  // 踰붿＜ AX: ?꾩궗 踰붿슜 ?꾩옄寃곗옱 諛?湲곗븞 ?뱀씤 ?뚰겕?뚮줈
  approval_workflow: {
    capabilityId: 'approval_workflow',
    setupSchema: approvalWorkflowSetupSchema,
    resources: approvalWorkflowResources,
  },

  // 踰붿＜ AY: ?꾨Ц ?덉쭏寃??諛?洹쒓꺽 怨듭감 ?먯젙 ???
  quality_inspection: {
    capabilityId: 'quality_inspection',
    setupSchema: qualityInspectionSetupSchema,
    resources: qualityInspectionResources,
  },

  // 踰붿＜ AZ: 怨듭젙/?ъ뼇 4M 蹂寃쎄?由?(ECN/ECO)
  change_management: {
    capabilityId: 'change_management',
    setupSchema: changeManagementSetupSchema,
    resources: changeManagementResources,
  },

  // 踰붿＜ BC: 湲곌컙 ?쒖젙 ?밴? & ?대깽???ㅼ?以꾨윭
  promotional_deal: {
    capabilityId: 'promotional_deal',
    setupSchema: promotionalDealSetupSchema,
    resources: promotionalDealResources,
  },

  // 30媛??몃? ?곕룞 ?녿뒗 ?낅┰ ?좉퇋 Capability
  daily_pos_reconciliation: {
    capabilityId: 'daily_pos_reconciliation',
    setupSchema: dailyPosReconciliationSetupSchema,
    resources: dailyPosReconciliationResources,
  },
  lost_card_rfid: {
    capabilityId: 'lost_card_rfid',
    setupSchema: lostCardRfidSetupSchema,
    resources: lostCardRfidResources,
  },
  valet_key_custody: {
    capabilityId: 'valet_key_custody',
    setupSchema: valetKeyCustodySetupSchema,
    resources: valetKeyCustodyResources,
  },
  coatroom_baggage: {
    capabilityId: 'coatroom_baggage',
    setupSchema: coatroomBaggageSetupSchema,
    resources: coatroomBaggageResources,
  },
  locker_emergency_override: {
    capabilityId: 'locker_emergency_override',
    setupSchema: lockerEmergencyOverrideSetupSchema,
    resources: lockerEmergencyOverrideResources,
  },
  sound_broadcast_schedule: {
    capabilityId: 'sound_broadcast_schedule',
    setupSchema: soundBroadcastScheduleSetupSchema,
    resources: soundBroadcastScheduleResources,
  },
  certificate_issuance: {
    capabilityId: 'certificate_issuance',
    setupSchema: certificateIssuanceSetupSchema,
    resources: certificateIssuanceResources,
  },
  customer_blacklist_guard: {
    capabilityId: 'customer_blacklist_guard',
    setupSchema: customerBlacklistGuardSetupSchema,
    resources: customerBlacklistGuardResources,
  },
  key_access_control: {
    capabilityId: 'key_access_control',
    setupSchema: keyAccessControlSetupSchema,
    resources: keyAccessControlResources,
  },
  consumable_dispenser: {
    capabilityId: 'consumable_dispenser',
    setupSchema: consumableDispenserSetupSchema,
    resources: consumableDispenserResources,
  },
  uniform_safety_gear: {
    capabilityId: 'uniform_safety_gear',
    setupSchema: uniformSafetyGearSetupSchema,
    resources: uniformSafetyGearResources,
  },
  petty_cash_expense: {
    capabilityId: 'petty_cash_expense',
    setupSchema: pettyCashExpenseSetupSchema,
    resources: pettyCashExpenseResources,
  },
  service_warranty_claim: {
    capabilityId: 'service_warranty_claim',
    setupSchema: serviceWarrantyClaimSetupSchema,
    resources: serviceWarrantyClaimResources,
  },
  custom_order_craft: {
    capabilityId: 'custom_order_craft',
    setupSchema: customOrderCraftSetupSchema,
    resources: customOrderCraftResources,
  },
  exhibition_art_curation: {
    capabilityId: 'exhibition_art_curation',
    setupSchema: exhibitionArtCurationSetupSchema,
    resources: exhibitionArtCurationResources,
  },
  vip_concierge_preference: {
    capabilityId: 'vip_concierge_preference',
    setupSchema: vipConciergePreferenceSetupSchema,
    resources: vipConciergePreferenceResources,
  },
  study_group_study_hall: {
    capabilityId: 'study_group_study_hall',
    setupSchema: studyGroupStudyHallSetupSchema,
    resources: studyGroupStudyHallResources,
  },
  mentor_mentee_match: {
    capabilityId: 'mentor_mentee_match',
    setupSchema: mentorMenteeMatchSetupSchema,
    resources: mentorMenteeMatchResources,
  },
  simple_pl_cashflow: {
    capabilityId: 'simple_pl_cashflow',
    setupSchema: simplePlCashflowSetupSchema,
    resources: simplePlCashflowResources,
  },
  field_dispatch: {
    capabilityId: 'field_dispatch',
    setupSchema: fieldDispatchSetupSchema,
    resources: fieldDispatchResources,
  },
  waitlist_queue: {
    capabilityId: 'waitlist_queue',
    setupSchema: waitlistQueueSetupSchema,
    resources: waitlistQueueResources,
  },
  baby_food_coop: {
    capabilityId: 'baby_food_coop',
    setupSchema: babyFoodCoopSetupSchema,
    resources: babyFoodCoopResources,
  },
};


// Core ?고????숈쟻 ?덉??ㅽ듃由ъ뿉 踰덈뱾 ?깅줉
registerCapabilityBundles(CAPABILITY_BUNDLES);

/**
 * 40? ?꾨갑???낆쥌 ?꾨━???좎뼵???뺤쓽 (40 Industry Preset Configurations)
 *
 * Core?밅apability?밣reset 3怨꾩링 ?꾧꺽 遺꾨━ ?먯튃:
 * 1. ?낆쥌蹂?蹂꾨룄 ?좏뵆由ъ??댁뀡??蹂듭젣?섏? ?딅뒗??
 * 2. ?먯옄??Capability(17醫???寃고빀怨??낅Т 洹쒖튃 ?좎뼵?쇰줈 40媛??낆쥌???⑥쟾???쒗쁽?쒕떎.
 * 3. 媛??꾨━?뗭? ?꾩닔/?좏깮 湲곕뒫, ?먯썝 ?쒗뵆由? ??븷 沅뚰븳, ?낅Т 洹쒖튃 諛??꾩꽦???섏?(Readiness)??紐낆떆?쒕떎.
 */
