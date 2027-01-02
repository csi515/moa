import assert from 'node:assert/strict';
import {
  calculateEventProfitLoss,
  detectAcquaintanceConflict,
  generateRotationSchedule,
  type RotationParticipant,
} from './rotationEngine';
import { buildDatingNoticeText } from './datingNoticeTemplates';

const males: RotationParticipant[] = [
  { applicationId: 'm1', seatCode: 'M-01', name: '김민수', gender: 'M', companyName: '삼성전자' },
  { applicationId: 'm2', seatCode: 'M-02', name: '이준호', gender: 'M', companyName: '카카오', blockedKeywords: ['박서연'] },
  { applicationId: 'm3', seatCode: 'M-03', name: '박도현', gender: 'M', companyName: '네이버' },
];

const females: RotationParticipant[] = [
  { applicationId: 'f1', seatCode: 'F-01', name: '최유진', gender: 'F', companyName: '삼성 전자' },
  { applicationId: 'f2', seatCode: 'F-02', name: '박서연', gender: 'F', companyName: '라인' },
  { applicationId: 'f3', seatCode: 'F-03', name: '정수아', gender: 'F', companyName: '토스' },
];

// 1. 동일 직장 / 차단 키워드 감지
assert.ok(detectAcquaintanceConflict(males[0], females[0])?.includes('동일 직장'));
assert.ok(detectAcquaintanceConflict(males[1], females[1])?.includes('차단 키워드'));
assert.equal(detectAcquaintanceConflict(males[2], females[2]), null);

// 2. 3:3 전체 로테이션 중복 없음 검증 + unavoidable 통계
const balanced = generateRotationSchedule(males, females);
assert.equal(balanced.totalRounds, 3);
const pairSet = new Set(
  balanced.slots.filter((s) => !s.isBye).map((s) => `${s.maleAppId}:${s.femaleAppId}`)
);
assert.equal(pairSet.size, 9);
assert.equal(balanced.conflicts.length, 2);
assert.equal(balanced.conflictStats.unavoidableConflictCount, 2);

// 3. 부분 라운드(3:3 중 2라운드) 자동 충돌 회피 검증
const baselinePartial = generateRotationSchedule(males, females, {
  requestedRounds: 2,
  avoidConflicts: false,
});
const avoidedPartial = generateRotationSchedule(males, females, {
  requestedRounds: 2,
  avoidConflicts: true,
});
assert.equal(baselinePartial.conflicts.length, 2);
assert.equal(avoidedPartial.conflicts.length, 0);
assert.equal(avoidedPartial.conflictStats.avoidedConflictCount, 2);
assert.equal(avoidedPartial.conflictStats.avoidanceRate, 1);
const avoidedPairs = new Set(
  avoidedPartial.slots.filter((s) => !s.isBye).map((s) => `${s.maleAppId}:${s.femaleAppId}`)
);
assert.equal(avoidedPairs.size, 6);

// 4. 결원(No-show) 3:2 불균형 시 Bye 라운드 자동 배정 검증
const unbalanced = generateRotationSchedule(males, females.slice(0, 2));
assert.equal(unbalanced.totalRounds, 3);
const byeSlots = unbalanced.slots.filter((s) => s.isBye);
assert.equal(byeSlots.length, 3);

// 5. P&L 정산 계산 검증
const pnl = calculateEventProfitLoss({
  confirmedCount: 20,
  ticketPrice: 55000,
  venueRentalFee: 300000,
  snackCostPerPerson: 12000,
});
assert.equal(pnl.grossRevenue, 1100000);
assert.equal(pnl.snackTotalCost, 240000);
assert.equal(pnl.netProfit, 560000);

// 6. 0원 안내문 템플릿 렌더링 검증 (공통 noticeTemplateEngine 연동)
const approvedMsg = buildDatingNoticeText('approved_payment', {
  venueName: '강남 라운지',
  eventTitle: '12기 로테이션',
  eventDate: '2027-01-10T19:00:00+09:00',
  participantName: '김민수',
  price: 55000,
  bankInfo: '신한 110-123-456789',
});
assert.ok(approvedMsg.includes('55,000원'));
assert.ok(approvedMsg.includes('신한 110-123-456789'));
assert.ok(!approvedMsg.includes('{{'));

const seatMsg = buildDatingNoticeText('confirmed_seat', {
  venueName: '강남 라운지',
  venueAddress: '서울 강남구 테헤란로 1',
  eventTitle: '12기 로테이션',
  eventDate: '2027-01-10T19:00:00+09:00',
  participantName: '김민수',
  seatCode: 'M-01',
});
assert.ok(seatMsg.includes('M-01'));
assert.ok(seatMsg.includes('테헤란로 1'));

console.log('rotationEngine.test.ts: ok');
