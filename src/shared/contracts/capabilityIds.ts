export type BundledPresetCapabilityId =
  // 기존 5대 기능
  | 'attendance'
  | 'passes'
  | 'locker'
  | 'booking'
  | 'inventory'
  // 범주 A: 공간·시설 점유 및 자원 순환
  | 'seat_room'
  | 'rental_equipment'
  | 'maintenance_checklist'
  // 범주 B: 인력 배정 및 작업 공정
  | 'instructor_match'
  | 'shift_schedule'
  | 'task_pipeline'
  // 범주 C: 정기 청구 및 무과금 원장
  | 'billing_invoicing'
  | 'ledger_simple'
  | 'credit_wallet'
  // 범주 D: 고객 맞춤 이력 & 신뢰 관리
  | 'consultation_crm'
  | 'treatment_chart'
  | 'safety_consent'
  // 범주 E: 맞춤 학습 & 성장 관리
  | 'curriculum_progress'
  // 범주 F: 자동화 CRM & 고객 리텐션
  | 'retention_marketing'
  // 범주 G: 비대면 주문 & 주방 공정 관리
  | 'table_order_kds'
  // 범주 H: 피트니스 체형 & 운동 케어
  | 'diet_body_log'
  // 범주 I: 통학 & 모빌리티 관제
  | 'vehicle_shuttle'
  | 'shuttle_dispatch'
  | 'volunteer_activity'
  | 'meal_survey'
  // 범주 J: 프리랜서 & 인센티브 정산
  | 'commission_payroll'
  // 범주 K: 시설 분실물·습득물 보관
  | 'lost_found'
  // 범주 L: 레시피 BOM & 원가 소모
  | 'recipe_bom'
  // 범주 M: 전자계약 & 환불 위약금
  | 'digital_contract'
  // 범주 N: 시간제 공간 타이머 & 초과과금
  | 'seat_timer_billing'
  // 범주 O: 시술 스타일북 & 업셀링
  | 'treatment_portfolio'
  // 범주 P: 정비 수리 공정 칸반 & 견적
  | 'work_order_kanban'
  // 범주 Q: 현장 순번 대기 & DID 호출
  | 'waitlist_turn_queue'
  // 범주 R: 노쇼 방지 보증금 에스크로
  | 'deposit_escrow'
  // 범주 S: 장비 수명 주기 & 감가상각
  | 'equipment_lifecycle'
  // 범주 T: 복합 패키지 분할 선수금
  | 'package_split_billing'
  // 범주 U: 단원평가 성적 채점 & 취약점 분석
  | 'exam_grade_analytics'
  // 범주 V: 좌석/룸 스마트 호출 & 디지털 벨보드
  | 'kiosk_staff_call'
  // 범주 W: 패밀리 연동 & 추천인 리워드
  | 'membership_referral_tree'
  // 범주 X: 주방 위생 HACCP & 보건증 만료
  | 'hygiene_haccp_log'
  // 범주 Y: 사업장 작업표준 & 위험성평가
  // 범주 Z: 공급처 원장 & 매입 세무 전표
  | 'vendor_ap_invoice'
  // 범주 AA: 직원 근태 & 법정 급여명세서
  | 'work_attendance_payroll'
  // 범주 AB: 사전 예약 픽업 칸반
  | 'pickup_orders'
  // 범주 AC: 모바일 전자 스탬프 / 칭찬 스티커
  | 'loyalty_stamp'
  // 범주 AD: 매장 내규·사규 관리
  | 'workplace_policy'
  // 범주 AE: 현장 소통 및 교대 인수인계
  | 'feedbacks'
  // 범주 AF: 무료 체험 및 상담 리드 전환 파이프라인
  | 'trial_funnel'
  // 범주 AG: 수업 일지 및 학부모 알림장 피드
  | 'learning_journal'
  // 범주 AH: 정기 승급 심사 및 모바일 합격증
  | 'level_assessment'
  // 범주 AI: 공간 턴어라운드 및 정비 버퍼
  | 'space_turnaround'
  // 범주 AJ: 소모품 안전재고 및 간이 발주서
  | 'supply_restock'
  // 범주 AK: 결석 보강 티켓 & 보강 슬롯 매칭
  | 'makeup_lesson_pass'
  // 범주 AL: 사전 문진표 & 맞춤 진단서
  | 'intake_assessment'
  // 범주 AM: 돌봄/활동 일일 알림장 & 타임라인 피드
  | 'daily_care_report'
  // 범주 AN: 강사 대진/대강 긴급 호출
  | 'substitute_dispatch'
  // 범주 AO: 모바일 일일 입장권 & QR 검표
  | 'entry_pass_ticket'
  // 범주 AP: 원내 발표회·대회 큐시트/심사
  | 'event_contest_hub'
  // 범주 AQ: 시설 안전사고·파손 경위서 & 보험 대장
  | 'facility_incident_report'
  // 범주 AR: 모바일 만족도·NPS 설문 조사 및 피드백 분석기
  | 'nps_survey_collector'
  // 범주 AS: 원생 성취 퀘스트 & 0원 W3C SVG 뱃지 수여 엔진
  | 'achievement_quest_badge'
  // 범주 AT: 고객 무료 주차 등록 & 상가 주차권 정산기
  | 'parking_validator'
  // 범주 AU: 긴급 휴원·재난 공지 & 모바일 수신확인 대장
  | 'emergency_alert_broadcast'
  // 범주 AV: 오프라인 내방객 전자 방명록 & 마케팅 동의기
  | 'digital_guestbook'
  // 범주 AX: 전사 범용 전자결재 및 기안 승인 워크플로
  | 'approval_workflow'
  // 범주 AY: 전문 품질검사 및 규격 공차 판정 대장
  | 'quality_inspection'
  // 범주 AZ: 공정/사양 4M 변경관리(ECN/ECO)
  | 'change_management'
  // 범주 BC: 기간 한정 특가 & 이벤트 스케줄러
  | 'promotional_deal'
  // 독립 신규 Capability
  | 'daily_pos_reconciliation'
  | 'lost_card_rfid'
  | 'valet_key_custody'
  | 'coatroom_baggage'
  | 'locker_emergency_override'
  | 'sound_broadcast_schedule'
  | 'certificate_issuance'
  | 'customer_blacklist_guard'
  | 'key_access_control'
  | 'consumable_dispenser'
  | 'uniform_safety_gear'
  | 'petty_cash_expense'
  | 'service_warranty_claim'
  | 'custom_order_craft'
  | 'exhibition_art_curation'
  | 'vip_concierge_preference'
  | 'study_group_study_hall'
  | 'mentor_mentee_match'
  | 'simple_pl_cashflow'
  | 'field_dispatch'
  | 'waitlist_queue'
  // 향후 지속적인 신규 Capability 추가를 위한 Open Union 확장 (자동완성 유지 + 유연한 확장)
  | (string & {});

export type PresetCapabilityId =
  | BundledPresetCapabilityId
  // 코어/공통 기반 기능 식별자 (Alias 및 코어 매핑용)
  | 'billing'
  | 'consultation'
  | 'commerce'
  | 'scheduling'
  | 'resources'
  | 'roster'
  | 'enrollment'
  | 'parent'
  | 'transport'
  | 'retail_inventory'
  | 'crm_tags'
  | 'billing_invoices';
