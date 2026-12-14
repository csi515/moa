import type React from 'react';
import { Cake, Dumbbell, Factory, Music, Sparkles, Waves } from 'lucide-react';
import { getCapabilityDisplayName } from '@/capabilities';

export const INDUSTRY_CARDS = [
  {
    id: 'first_birthday_party',
    title: '행사장 · 연회/파티',
    subtitle: '홀/룸 타임 예약, 세팅·철수 버퍼, 플래너 수수료 및 식순 브리핑',
    badge: '인기 행사장',
    icon: Cake,
    color: 'amber',
  },
  {
    id: 'piano',
    title: '피아노 학원',
    subtitle: '피아노 연습실 5개, 전임/파트 강사 직급, 30분 상담시간 자동 세팅',
    badge: '추천',
    icon: Music,
    color: 'indigo',
  },
  {
    id: 'sauna',
    title: '사우나 / 찜질방',
    subtitle: '남탕/여탕 락커 1~50번, 주/야간 카운터, 상시 18시간 운영 자동 세팅',
    badge: '인기',
    icon: Waves,
    color: 'cyan',
  },
  {
    id: 'pilates',
    title: '필라테스 스튜디오',
    subtitle: '리포머/체어/개인레슨실, 수석/일반 강사, 50분 수업 슬롯 자동 세팅',
    badge: '피트니스',
    icon: Dumbbell,
    color: 'emerald',
  },
  {
    id: 'custom',
    title: '자유 맞춤 선택',
    subtitle: '필요한 운영 도구를 직접 골라 맞춤 매장을 구성합니다.',
    badge: '자유 커스텀',
    icon: Sparkles,
    color: 'indigo',
  },
];

export const CUSTOM_MODE_CATEGORIES: Array<{
  categoryName: string;
  description: string;
  tools: Array<{ id: string; label: string; desc: string }>;
}> = [
  {
    categoryName: '출결 / 회원 관리',
    description: '고객 출결 체크인, 이용권 및 회원 정보 관리',
    tools: [
      { id: 'attendance', label: '출결 체크인', desc: '키오스크 및 번호 입력 출결 기록' },
      { id: 'passes', label: '이용권 / 회원권', desc: '횟수제, 기간제 수강권 및 패스' },
      { id: 'consultation_crm', label: '고객 상담 CRM', desc: '신규 문의 및 고객 상담 이력' },
      { id: 'trial_funnel', label: '체험 및 상담 리드', desc: '무료 체험 유입 및 전환 파이프라인' },
      { id: 'parent', label: '학부모 / 보호자 알림', desc: '출결 및 활동 알림장 연동' },
    ],
  },
  {
    categoryName: '시간표 / 수업 / 예약',
    description: '수업 예약, 스케줄표 및 마감 취소 대기열',
    tools: [
      { id: 'booking', label: '시간표 예약 관리', desc: '수업 및 레슨 타임테이블 예약' },
      { id: 'waitlist_queue', label: '마감 취소 대기열 FIFO', desc: '취소 발생 시 선착순 제안 발송' },
      { id: 'instructor_match', label: '강사 / 담당자 매칭', desc: '고객별 1:1 담당자 배정' },
      { id: 'shift_schedule', label: '직원 교대 근무', desc: '스태프 근무 스케줄 배정' },
    ],
  },
  {
    categoryName: '공간 / 좌석 / 시설 정비',
    description: '룸·타석·좌석 배정, 정비 버퍼 및 시간제 과금',
    tools: [
      { id: 'seat_room', label: '좌석 / 룸 배정', desc: '타석, 연습실, 스튜디오 공간 배정' },
      { id: 'space_turnaround', label: '공간 정비/청소 버퍼', desc: '이용 종료 후 15분 환기/청소 버퍼' },
      { id: 'seat_timer_billing', label: '시간제 공간 타이머', desc: '분/시간 단위 이용료 및 초과 과금' },
      { id: 'locker', label: '사물함 / 락커', desc: '고정 락커 및 일일 락커 관리' },
      { id: 'maintenance_checklist', label: '시설 점검 체크리스트', desc: '매장 일일 위생/안전 점검표' },
    ],
  },
  {
    categoryName: '판매 / 수납 / 매출 관리',
    description: '결제 청구서, 재고 관리 및 특가 이벤트',
    tools: [
      { id: 'billing_invoicing', label: '청구 / 수납 인보이스', desc: '이용료 청구서 및 수납 영수증' },
      { id: 'inventory', label: '상품 판매 및 재고', desc: '소매 제품 입출고 및 재고' },
      { id: 'promotional_deal', label: '기간 한정 특가 & 이벤트', desc: '얼리버드 및 시즌 할인 스케줄러' },
      { id: 'ledger_simple', label: '간편 매출 장부', desc: '일일 수납액 및 간편 손익 집계' },
      { id: 'credit_wallet', label: '선불 충전금 크레딧', desc: '선불 적립금 충전 및 차감' },
    ],
  },
  {
    categoryName: '현장 파견 / 고객 만족',
    description: '출장 방문 관리, 안전 서약 및 고객 소통',
    tools: [
      { id: 'field_dispatch', label: '출장 및 방문 파견', desc: '방문 일정, 이동 버퍼 및 지도 길안내' },
      { id: 'safety_consent', label: '전자 동의 / 안전 서약', desc: '터치패드 전자 서명 및 면책 동의' },
      { id: 'loyalty_stamp', label: '모바일 전자 스탬프', desc: '방문 칭찬 스탬프 및 쿠폰' },
      { id: 'feedbacks', label: '고객 건의 / 소통함', desc: '고객 피드백 수집 및 인수인계' },
    ],
  },
];

export const CAPABILITY_LABEL_MAP: Record<string, string> = {
  attendance: '출결 체크인',
  booking: '예약 관리',
  passes: '이용권·회원권',
  locker: '사물함·락커',
  inventory: '재고 관리',
  seat_room: '좌석·공간 배정',
  rental_equipment: '장비 렌탈',
  maintenance_checklist: '점검 체크리스트',
  instructor_match: '강사 매칭',
  shift_schedule: '교대 근무',
  task_pipeline: '작업 파이프라인',
  billing_invoicing: '청구·인보이스',
  ledger_simple: '간편 장부',
  credit_wallet: '충전금·크레딧',
  consultation_crm: '상담 CRM',
  treatment_chart: '시술 차트',
  safety_consent: '안전 서약',
  parking_validator: '주차 정산·등록',
  emergency_alert_broadcast: '긴급 재난·공지 방송',
  digital_guestbook: '전자 방명록',
  trial_funnel: '체험 수업 유입',
  learning_journal: '수업·학습 일지',
  level_assessment: '급수·레벨 평가',
  daily_care_report: '돌봄·활동 알림장',
  vehicle_shuttle: '등하원 셔틀',
  makeup_lesson_pass: '보강권 발행',
  diet_body_log: '식단·체형 일지',
  exam_grade_analytics: '단원평가·성적 분석',
  entry_pass_ticket: '출입 티켓·패스',
  achievement_quest_badge: '퀘스트 뱃지·메달',
  facility_incident_report: '사고·파손 보고서',
  nps_survey_collector: '만족도 NPS 조사',
  workplace_policy: '매장 사규·서약',
  feedbacks: '고객 건의함',
  substitute_dispatch: '대강사 파견',
  recipe_bom: '부품표(BOM)·소모',
  quality_inspection: '품질검사·공차',
  approval_workflow: '전자결재·승인',
  change_management: '4M 변경관리(ECN)',
  supply_restock: '자재 발주·입고',
};

export function formatCapabilityLabel(cap: string): string {
  return CAPABILITY_LABEL_MAP[cap] || getCapabilityDisplayName(cap);
}

export const CATEGORY_TABS: Array<{ id: string; label: string; icon?: React.ComponentType<{ className?: string }> }> = [
  { id: 'all', label: '전체' },
  { id: 'education', label: '교육·학원' },
  { id: 'fitness', label: '운동·피트니스' },
  { id: 'beauty', label: '뷰티' },
  { id: 'wellness', label: '웰니스·스파' },
  { id: 'studio', label: '공간·스튜디오' },
  { id: 'childcare', label: '키즈·돌봄' },
  { id: 'manufacturing', label: '제조·가공', icon: Factory },
  { id: 'other', label: '기타 서비스' },
];
