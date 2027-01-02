import assert from 'node:assert/strict';
import {
  formatKoreanWonLabel,
  renderNoticeLines,
  renderNoticeTemplate,
} from './noticeTemplateEngine';

assert.equal(formatKoreanWonLabel(0), '무료');
assert.equal(formatKoreanWonLabel(undefined), '무료');
assert.equal(formatKoreanWonLabel(55000), '55,000원');

const rendered = renderNoticeTemplate(
  '[{{venue}}] {{title}} · 좌석 {{seatCode}} / 공개 {{revealAt}} / {{missing}}',
  {
    venue: '강남 라운지',
    title: '12기 로테이션',
    seatCode: 'M-03',
    revealAt: '22:30',
  }
);
assert.equal(rendered, '[강남 라운지] 12기 로테이션 · 좌석 M-03 / 공개 22:30 / ');

const lines = renderNoticeLines(
  [
    '[{{venue}}] {{participant}}님 안내',
    '',
    '참가비: {{fee}}',
    false,
    null,
    '쿠폰: {{coupon}}',
  ],
  {
    venue: '강남 라운지',
    participant: '김민수',
    fee: formatKoreanWonLabel(55000),
    coupon: '1만원 할인권',
  }
);
assert.equal(lines, '[강남 라운지] 김민수님 안내\n\n참가비: 55,000원\n쿠폰: 1만원 할인권');

console.log('noticeTemplateEngine.test.ts: ok');
