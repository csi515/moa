import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AcademyEvent } from '@/core/events';
import type { ContestEntry, EventContest } from './eventContestEngine';
import {
  buildAchievementExportItems,
  buildAchievementExportKey,
  buildAwardCongratsNoticeText,
  buildAwardSvgFilename,
  buildPendingFollowUpNoticeText,
  buildRecruitmentNoticeText,
  buildRehearsalOrderNoticeText,
  partitionAchievementExportItems,
} from './eventNoticeAndAwardHelpers';

const SAMPLE_EVENT: AcademyEvent = {
  id: 'ev-101',
  title: '가을 정기 연주회',
  startDate: '2027-10-20',
  type: 'concert',
  description: '드레스 코드: 단정한 정장',
  participationFee: 30000,
  participantIds: ['s1', 's2'],
};

const SAMPLE_CONTEST: EventContest = {
  id: 'ev-101',
  organizationId: 'org-1',
  title: '가을 정기 연주회',
  eventCategory: 'concert',
  eventDate: '2027-10-20',
  venueName: '모아 피아노',
  entryFee: 30000,
  registrationDeadline: '2027-10-20',
  status: 'open',
};

const SAMPLE_ENTRIES: ContestEntry[] = [
  {
    id: 'ev-101_s2',
    organizationId: 'org-1',
    contestId: 'ev-101',
    participantId: 's2',
    participantName: '이서연',
    performancePiece: '쇼팽 녹턴 Op.9 No.2',
    entryOrder: 2,
    scoreDetails: {},
    finalScore: 0,
    awardTitle: '연주 참가증',
    certificateIssued: false,
    status: 'confirmed',
  },
  {
    id: 'ev-101_s1',
    organizationId: 'org-1',
    contestId: 'ev-101',
    participantId: 's1',
    participantName: '김민준',
    performancePiece: '모차르트 소나타 K.545',
    entryOrder: 1,
    scoreDetails: {},
    finalScore: 0,
    awardTitle: '우수상',
    certificateIssued: true,
    status: 'performed',
  },
];

describe('eventNoticeAndAwardHelpers', () => {
  it('buildAchievementExportItems includes only participating entries and trims songTitle', () => {
    const compEvent: AcademyEvent = { ...SAMPLE_EVENT, id: 'ev-comp', type: 'competition' };
    const items = buildAchievementExportItems(compEvent, [
      { studentId: 's1', studentName: '김민준', status: 'participating', pieceTitle: '  쇼팽 왈츠  ' },
      { studentId: 's2', studentName: '이서연', status: 'pending', pieceTitle: '바흐 인벤션' },
      { studentId: 's3', studentName: '박지호', status: 'declined', pieceTitle: '' },
      { studentId: 's4', studentName: '최유나', status: 'participating', pieceTitle: '   ' },
    ]);

    assert.equal(items.length, 2);
    assert.equal(items[0].eventType, 'competition');
    assert.equal(items[0].songTitle, '쇼팽 왈츠');
    assert.equal(items[0].entryId, 'ev-comp_s1');
    assert.equal(items[0].result, '참가');
    assert.equal(items[1].songTitle, undefined);
  });

  it('partitionAchievementExportItems skips already-exported keys idempotently', () => {
    const items = buildAchievementExportItems(SAMPLE_EVENT, [
      { studentId: 's1', studentName: '김민준', status: 'participating', pieceTitle: '곡1' },
      { studentId: 's2', studentName: '이서연', status: 'participating', pieceTitle: '곡2' },
    ]);
    const existing = new Set([buildAchievementExportKey('ev-101', 'ev-101_s1')]);
    const { toCreate, skippedCount } = partitionAchievementExportItems(items, existing);

    assert.equal(skippedCount, 1);
    assert.equal(toCreate.length, 1);
    assert.equal(toCreate[0].studentId, 's2');
  });

  it('builds recruitment notice with formatted fee and free label', () => {
    const paid = buildRecruitmentNoticeText({ event: SAMPLE_EVENT, venueName: '모아 피아노' });
    assert.ok(paid.includes('[모아 피아노] 가을 정기 연주회 참가 안내'));
    assert.ok(paid.includes('30,000원'));
    assert.ok(paid.includes('드레스 코드: 단정한 정장'));

    const free = buildRecruitmentNoticeText({
      event: { ...SAMPLE_EVENT, participationFee: 0, description: undefined },
      venueName: '모아 피아노',
    });
    assert.ok(free.includes('참가비: 무료'));
  });

  it('builds pending follow-up notice with optional piece title', () => {
    const text = buildPendingFollowUpNoticeText({
      event: SAMPLE_EVENT,
      venueName: '모아 피아노',
      participantName: '이서연',
      pieceTitle: '엘리제를 위하여',
    });
    assert.ok(text.includes('이서연'));
    assert.ok(text.includes('엘리제를 위하여'));
  });

  it('builds rehearsal order notice sorted by entryOrder with zero-padded numbers', () => {
    const text = buildRehearsalOrderNoticeText({
      contest: SAMPLE_CONTEST,
      entries: SAMPLE_ENTRIES,
    });
    const idx1 = text.indexOf('No.01 김민준');
    const idx2 = text.indexOf('No.02 이서연');
    assert.ok(idx1 >= 0 && idx2 > idx1);
  });

  it('builds congrats notice including award title when present', () => {
    const text = buildAwardCongratsNoticeText({
      event: SAMPLE_EVENT,
      venueName: '모아 피아노',
      entries: SAMPLE_ENTRIES,
    });
    assert.ok(text.includes('[참가자 2명]'));
    assert.ok(text.includes('김민준 (모차르트 소나타 K.545 · 우수상)'));
  });

  it('sanitizes award SVG filename', () => {
    const filename = buildAwardSvgFilename('2027 가을/콩쿠르: 본선*', '김 민준?');
    assert.equal(filename, '2027_가을_콩쿠르_본선_김_민준_상장.svg');
  });
});
