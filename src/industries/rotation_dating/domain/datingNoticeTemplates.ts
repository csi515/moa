import {
  formatKoreanWonLabel,
  renderNoticeLines,
  type NoticeTemplateVariables,
} from '@/shared/notice/noticeTemplateEngine';

export type DatingNoticeTemplateId =
  | 'approved_payment'
  | 'confirmed_seat'
  | 'match_reveal'
  | 'unmatched_rejoin';

export interface DatingNoticeContext {
  venueName: string;
  venueAddress?: string | null;
  eventTitle: string;
  eventDate: string;
  participantName: string;
  price?: number | null;
  bankInfo?: string | null;
  seatCode?: string | null;
  revealAt?: string | null;
  couponLabel?: string | null;
}

export const DATING_NOTICE_TEMPLATES: Record<
  DatingNoticeTemplateId,
  { label: string; lines: readonly string[] }
> = {
  approved_payment: {
    label: '서류 승인 · 입금 안내',
    lines: [
      '[{{venue}}] {{participant}}님 서류 승인 안내',
      '',
      '안녕하세요, {{venue}}입니다.',
      '\'{{title}}\' ({{date}}) 참가 서류 심사가 승인되었습니다.',
      '',
      '- 참가비: {{fee}}',
      '- 입금 계좌: {{bankInfo}}',
      '',
      '입금 확인 후 좌석 코드와 행사장 상세 안내를 발송드리겠습니다.',
      '감사합니다.',
    ],
  },
  confirmed_seat: {
    label: '확정 · 좌석 · 오시는 길',
    lines: [
      '[{{venue}}] {{participant}}님 좌석 확정 안내',
      '',
      '입금이 확인되어 \'{{title}}\' 참가가 확정되었습니다.',
      '',
      '- 일시: {{date}}',
      '- 장소: {{venue}} {{address}}',
      '- 좌석 코드: {{seatCode}}',
      '',
      '시작 10분 전까지 체크인을 완료해 주세요. 현장에서 뵙겠습니다!',
    ],
  },
  match_reveal: {
    label: '매칭 결과 공개 안내',
    lines: [
      '[{{venue}}] {{title}} 매칭 결과 공개 안내',
      '',
      '안녕하세요, {{participant}}님.',
      '오늘 행사에 함께해 주셔서 감사합니다.',
      '',
      '- 매칭 공개 시각: {{revealAt}}',
      '',
      '안내드린 전용 링크에서 공개 시각 이후 상호 매칭 여부와 연락처를 확인하실 수 있습니다.',
    ],
  },
  unmatched_rejoin: {
    label: '미매칭 재참가 할인 안내',
    lines: [
      '[{{venue}}] {{participant}}님 다음 회차 감사 혜택',
      '',
      '\'{{title}}\'에 소중한 시간을 내어 주셔서 감사합니다.',
      '이번 회차는 인연이 닿지 않았지만, 다음 로테이션 파티에서 사용할 수 있는 혜택을 드립니다.',
      '',
      '- 혜택: {{coupon}}',
      '',
      '편하신 일정의 회차에 다시 신청해 주세요. 감사합니다.',
    ],
  },
};

function toVariables(ctx: DatingNoticeContext): NoticeTemplateVariables {
  return {
    venue: ctx.venueName.trim() || '모아 파티',
    address: ctx.venueAddress?.trim() ? `(${ctx.venueAddress.trim()})` : '',
    title: ctx.eventTitle.trim(),
    date: ctx.eventDate.slice(0, 16).replace('T', ' '),
    participant: ctx.participantName.trim() || '참가자',
    fee: formatKoreanWonLabel(ctx.price),
    bankInfo: ctx.bankInfo?.trim() || '운영자에게 문의',
    seatCode: ctx.seatCode?.trim() || '배정 예정',
    revealAt: ctx.revealAt ? ctx.revealAt.slice(0, 16).replace('T', ' ') : '행사 종료 후 안내',
    coupon: ctx.couponLabel?.trim() || '재참가 10,000원 할인권',
  };
}

/**
 * Render a zero-cost clipboard-ready notice text for rotation_dating.
 */
export function buildDatingNoticeText(
  templateId: DatingNoticeTemplateId,
  ctx: DatingNoticeContext
): string {
  const def = DATING_NOTICE_TEMPLATES[templateId];
  return renderNoticeLines(def.lines, toVariables(ctx)).trim();
}
