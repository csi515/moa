import {
  formatKoreanWonLabel,
  renderNoticeLines,
  type NoticeTemplateVariables,
} from '@/shared/notice/noticeTemplateEngine';
import { formatLocalDateTimeDisplay } from '@/shared/utils/localDate';

export type DatingNoticeTemplateId =
  | 'approved_payment'
  | 'confirmed_seat'
  | 'match_reveal'
  | 'unmatched_rejoin'
  | 'recovery_link';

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
  participantUrl?: string | null;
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
      "'{{title}}' ({{date}}) 참가 서류 심사가 승인되었습니다.",
      '',
      '- 참가비: {{fee}}',
      '- 입금 계좌: {{bankInfo}}',
      '{{participantLinkLine}}',
      '입금 확인 후 좌석 코드와 행사장 상세 안내를 발송드리겠습니다.',
      '감사합니다.',
    ],
  },
  confirmed_seat: {
    label: '확정 · 좌석 · 오시는 길',
    lines: [
      '[{{venue}}] {{participant}}님 좌석 확정 안내',
      '',
      "입금이 확인되어 '{{title}}' 참가가 확정되었습니다.",
      '',
      '- 일시: {{date}}',
      '- 장소: {{venue}} {{address}}',
      '- 좌석 코드: {{seatCode}}',
      '{{participantLinkLine}}',
      '시작 10분 전까지 전용 링크의 입장 QR로 체크인을 완료해 주세요. 현장에서 뵙겠습니다!',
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
      '{{participantLinkLine}}',
      '안내드린 전용 링크에서 공개 시각 이후 상호 매칭 여부와 연락처를 확인하실 수 있습니다.',
    ],
  },
  unmatched_rejoin: {
    label: '미매칭 재참가 할인 안내',
    lines: [
      '[{{venue}}] {{participant}}님 다음 회차 감사 혜택',
      '',
      "'{{title}}'에 소중한 시간을 내어 주셔서 감사합니다.",
      '이번 회차는 인연이 닿지 않았지만, 다음 로테이션 파티에서 사용할 수 있는 혜택을 드립니다.',
      '',
      '- 혜택: {{coupon}}',
      '',
      '편하신 일정의 회차에 다시 신청해 주세요. 감사합니다.',
    ],
  },
  recovery_link: {
    label: '전용 참여 링크 재안내',
    lines: [
      '[{{venue}}] {{participant}}님 전용 참여 링크 안내',
      '',
      "'{{title}}' 진행 상태 확인, 입장 QR, 라운드 배정, 투표 및 매칭 결과 확인은 아래 링크에서 가능합니다.",
      '',
      '{{participantUrl}}',
      '',
      '※ 본인 전용 링크이므로 타인에게 공유하지 말아 주세요.',
    ],
  },
};

function toVariables(ctx: DatingNoticeContext): NoticeTemplateVariables {
  const url = ctx.participantUrl?.trim() ?? '';
  return {
    venue: ctx.venueName.trim() || '모아 파티',
    address: ctx.venueAddress?.trim() ? `(${ctx.venueAddress.trim()})` : '',
    title: ctx.eventTitle.trim(),
    date: formatLocalDateTimeDisplay(ctx.eventDate),
    participant: ctx.participantName.trim() || '참가자',
    fee: formatKoreanWonLabel(ctx.price),
    bankInfo: ctx.bankInfo?.trim() || '운영자에게 문의',
    seatCode: ctx.seatCode?.trim() || '배정 예정',
    revealAt: formatLocalDateTimeDisplay(ctx.revealAt, '행사 종료 후 안내'),
    coupon: ctx.couponLabel?.trim() || '재참가 10,000원 할인권',
    participantUrl: url || '전용 링크를 운영자에게 문의해 주세요.',
    participantLinkLine: url ? `- 전용 참여 링크: ${url}\n` : '',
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
