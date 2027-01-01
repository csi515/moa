/**
 * Phase 3 pure helpers for event_contest_hub:
 * - Industry-agnostic repertoire option & achievement export types
 * - 0-cost notice/announcement template builders (clipboard-ready, no external SDK)
 * - W3C SVG award download & print utilities
 */
import type { AcademyEvent } from '@/core/events';
import {
  renderContestSvgAward,
  type ContestEntry,
  type EventContest,
} from './eventContestEngine';

export interface ParticipationEntryLike {
  studentId: string;
  studentName: string;
  status: 'participating' | 'pending' | 'declined';
  pieceTitle: string;
}

export interface EventRepertoireOption {
  id: string;
  title: string;
  /** Optional subtitle shown in autocomplete (e.g., composer · level) */
  subtitle?: string;
  /** Optional category tag (e.g., 'competition' | 'repertoire') */
  category?: string;
}

export interface EventAchievementExportItem {
  eventId: string;
  entryId: string;
  studentId: string;
  studentName: string;
  eventType: 'concert' | 'competition';
  eventTitle: string;
  eventDate: string;
  result?: string;
  songTitle?: string;
}

export interface EventAchievementExportResult {
  createdCount: number;
  skippedCount: number;
}

export type EventNoticeTemplateId = 'recruitment' | 'rehearsal' | 'pending' | 'congrats';

export function buildAchievementExportKey(eventId: string, entryId: string): string {
  return `${eventId}:${entryId}`;
}

/**
 * Build idempotent achievement export payloads from participating board entries.
 */
export function buildAchievementExportItems(
  event: AcademyEvent,
  entries: readonly ParticipationEntryLike[]
): EventAchievementExportItem[] {
  const eventType: 'concert' | 'competition' =
    event.type === 'competition' ? 'competition' : 'concert';

  return entries
    .filter((entry) => entry.status === 'participating')
    .map((entry) => {
      const entryId = `${event.id}_${entry.studentId}`;
      const piece = entry.pieceTitle.trim();
      return {
        eventId: event.id,
        entryId,
        studentId: entry.studentId,
        studentName: entry.studentName,
        eventType,
        eventTitle: event.title,
        eventDate: event.startDate,
        result: eventType === 'competition' ? '참가' : '연주 참가',
        songTitle: piece || undefined,
      };
    });
}

/**
 * Filter out items whose export key already exists in the destination store.
 */
export function partitionAchievementExportItems(
  items: readonly EventAchievementExportItem[],
  existingKeys: ReadonlySet<string>
): { toCreate: EventAchievementExportItem[]; skippedCount: number } {
  const toCreate: EventAchievementExportItem[] = [];
  let skippedCount = 0;
  for (const item of items) {
    const key = buildAchievementExportKey(item.eventId, item.entryId);
    if (existingKeys.has(key)) {
      skippedCount += 1;
    } else {
      toCreate.push(item);
    }
  }
  return { toCreate, skippedCount };
}

function formatKoreanWon(amount?: number): string {
  const safe = Math.max(0, Math.round(Number(amount ?? 0)));
  if (safe === 0) return '무료';
  return `${safe.toLocaleString('ko-KR')}원`;
}

/**
 * 1. 모집/신청 안내문
 */
export function buildRecruitmentNoticeText(params: {
  event: AcademyEvent;
  venueName: string;
}): string {
  const { event, venueName } = params;
  const lines = [
    `[${venueName}] ${event.title} 참가 안내`,
    '',
    `안녕하세요. ${venueName}입니다.`,
    `다가오는 '${event.title}' 일정을 아래와 같이 안내드립니다.`,
    '',
    `- 일시: ${event.startDate}`,
    `- 장소: ${venueName}`,
    `- 참가비: ${formatKoreanWon(event.participationFee)}`,
  ];
  if (event.description?.trim()) {
    lines.push(`- 안내: ${event.description.trim()}`);
  }
  lines.push('', '참가 희망 여부와 연주곡을 회신해 주시면 순번 및 준비 일정을 안내드리겠습니다.');
  lines.push('감사합니다.');
  return lines.join('\n');
}

/**
 * 2. 고민 중 / 미회신 개별 안내문
 */
export function buildPendingFollowUpNoticeText(params: {
  event: AcademyEvent;
  venueName: string;
  participantName: string;
  pieceTitle?: string;
}): string {
  const { event, venueName, participantName, pieceTitle } = params;
  const lines = [
    `[${venueName}] ${participantName} ${event.title} 참가 확인 안내`,
    '',
    `안녕하세요. ${venueName}입니다.`,
    `'${event.title}' (${event.startDate}) 참가 여부를 확인드리고자 연락드립니다.`,
  ];
  if (pieceTitle?.trim()) {
    lines.push(`현재 준비/희망 곡은 '${pieceTitle.trim()}'으로 메모되어 있습니다.`);
  }
  lines.push(
    '',
    '편하신 시간에 참가 여부(참가/보류/불참)를 회신해 주시면 무대 순서 편성에 반영하겠습니다.',
    '궁금하신 점이 있으시면 언제든 문의해 주세요. 감사합니다.'
  );
  return lines.join('\n');
}

/**
 * 3. 리허설 · 순서 안내문
 */
export function buildRehearsalOrderNoticeText(params: {
  contest: EventContest;
  entries: readonly ContestEntry[];
}): string {
  const { contest, entries } = params;
  const sorted = [...entries].sort((a, b) => a.entryOrder - b.entryOrder);
  const lines = [
    `[${contest.venueName}] ${contest.title} 순서 안내`,
    '',
    `안녕하세요. ${contest.venueName}입니다.`,
    `행사 당일 무대 순서를 안내드립니다. (일시: ${contest.eventDate})`,
    '',
  ];
  if (sorted.length === 0) {
    lines.push('아직 확정된 참가 순서가 없습니다.');
  } else {
    for (const item of sorted) {
      const padOrder = String(item.entryOrder).padStart(2, '0');
      lines.push(`No.${padOrder} ${item.participantName} — ${item.performancePiece}`);
    }
  }
  lines.push('', '리허설 및 복장 안내는 원내 공지를 확인해 주세요. 많은 응원 부탁드립니다!');
  return lines.join('\n');
}

/**
 * 4. 행사 종료 후 수상 · 참가 축하 메시지
 */
export function buildAwardCongratsNoticeText(params: {
  event: AcademyEvent;
  venueName: string;
  entries: readonly ContestEntry[];
}): string {
  const { event, venueName, entries } = params;
  const lines = [
    `[${venueName}] ${event.title} 마무리 및 감사 인사`,
    '',
    `안녕하세요. ${venueName}입니다.`,
    `많은 분들의 응원 속에 '${event.title}' (${event.startDate})를 무사히 마쳤습니다.`,
    '무대를 빛내준 모든 참가자들과 응원해 주신 학부모님께 진심으로 감사드립니다.',
  ];
  if (entries.length > 0) {
    lines.push('', `[참가자 ${entries.length}명]`);
    for (const item of entries) {
      const award = item.awardTitle ? ` · ${item.awardTitle}` : '';
      lines.push(`- ${item.participantName} (${item.performancePiece}${award})`);
    }
  }
  lines.push('', '소중한 경험이 다음 성장으로 이어질 수 있도록 계속 함께하겠습니다. 감사합니다.');
  return lines.join('\n');
}

/**
 * Sanitize SVG award download filename (safe across OSes).
 */
export function buildAwardSvgFilename(contestTitle: string, participantName: string): string {
  const clean = (value: string) =>
    value
      .trim()
      .replace(/[\\/:*?"<>|\s]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'award';
  return `${clean(contestTitle)}_${clean(participantName)}_상장.svg`;
}

/**
 * Trigger client-side download of a W3C SVG award file.
 */
export function downloadContestSvgAward(contest: EventContest, entry: ContestEntry): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const svg = renderContestSvgAward(contest, entry);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = buildAwardSvgFilename(contest.title, entry.participantName);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/**
 * Open a clean A4 print preview window containing one or more SVG awards.
 * Returns false if the browser blocks the popup.
 */
export function printContestSvgAwards(
  contest: EventContest,
  entries: readonly ContestEntry[]
): boolean {
  if (typeof window === 'undefined' || entries.length === 0) return false;
  const printWindow = window.open('', '_blank', 'width=820,height=980');
  if (!printWindow) return false;

  const pages = entries
    .map(
      (entry) =>
        `<div class="award-page">${renderContestSvgAward(contest, entry)}</div>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>상장 인쇄 - ${contest.title.replace(/[<>&"]/g, '')}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; background: #f1f5f9; font-family: sans-serif; }
    .award-page {
      width: 100%;
      max-width: 186mm;
      margin: 0 auto 16px auto;
      background: #ffffff;
      page-break-after: always;
    }
    .award-page:last-child { page-break-after: auto; }
    svg { display: block; width: 100%; height: auto; }
    @media print {
      body { padding: 0; background: #ffffff; }
      .award-page { margin: 0 auto; max-width: none; }
    }
  </style>
</head>
<body>${pages}<script>window.addEventListener('load',function(){setTimeout(function(){window.print();},150);});</script></body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  return true;
}
