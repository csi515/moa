import { DEFAULT_LOCATION_TIMEZONE } from '@/core/locations/types';
export {
  toBusinessDateString,
  getBusinessToday,
  getBusinessYearMonth,
  formatBusinessYmd,
  getBusinessStartOfDay,
  getBusinessEndOfDay,
  isSameBusinessDay,
  calculateRemainingDays,
  DEFAULT_BUSINESS_TIMEZONE,
} from '@/core/utils/businessDate';

/** 브라우저 로컬 타임존 기준 날짜 유틸 (출결·레슨·대시보드 통일) */

/** 결정론적 타임스탬프 ISO 문자열 */
export function nowIsoLocal(now?: Date | string | number): string {
  if (now === undefined) return new Date(Date.now()).toISOString();
  return (now instanceof Date ? now : new Date(now)).toISOString();
}

export function todayIsoLocal(now: Date = new Date()): string {
  return formatIsoDateLocal(now);
}

const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;

/**
 * YYYY-MM-DD 를 로컬 달력 날짜로 표시한다.
 * `new Date(iso).toISOString()` 파싱과 섞지 않는다.
 */
export function formatKoreanDateLocal(isoDate?: string | null): string {
  if (!isoDate) return '-';
  const ymd = isoDate.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const local = new Date(year, month - 1, day);
  if (Number.isNaN(local.getTime())) return isoDate;
  return `${year}년 ${month}월 ${day}일 (${WEEKDAY_KO[local.getDay()]})`;
}

export function yearMonthLocal(now: Date = new Date()): string {
  return formatIsoDateLocal(now).slice(0, 7);
}

export function formatIsoDateLocal(date: Date): string {
  return formatDateParts(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/**
 * `<input type="datetime-local">` 값(브라우저 로컬 벽시계 `YYYY-MM-DDTHH:mm[:ss]`).
 * `toISOString().slice(0, 16)` 은 UTC 시각이라 KST에서 9시간 밀린다.
 */
export function formatLocalDateTimeInput(date: Date, withSeconds = false): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const base = `${formatIsoDateLocal(date)}T${hh}:${mm}`;
  if (!withSeconds) return base;
  return `${base}:${String(date.getSeconds()).padStart(2, '0')}`;
}

export function shiftDateIso(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return formatIsoDateLocal(d);
}

/**
 * 이용권·사물함 유효기간 규칙: **만료일 포함(inclusive)**.
 * N일권은 시작일을 1일째로 세어 N일째 되는 날이 만료일이다 (start + N - 1).
 * 예) 2026-12-09 시작 90일권 → 만료일 2027-03-08, 만료일 당일까지 사용 가능.
 */
export function inclusiveEndDateIso(startIso: string, days: number): string {
  const n = Math.max(1, Math.floor(Number.isFinite(days) ? days : 1));
  return shiftDateIso(startIso, n - 1);
}

/**
 * 만료일 포함 규칙의 기간 연장.
 * - 아직 유효(만료일 ≥ 오늘): 기존 만료일 다음 날부터 N일 → 만료일 + N
 * - 이미 만료/미설정: 오늘부터 N일 → 오늘 + N - 1
 */
export function extendInclusiveEndDateIso(
  currentEndIso: string | null | undefined,
  extendDays: number,
  todayIso: string
): string {
  const n = Math.max(1, Math.floor(Number.isFinite(extendDays) ? extendDays : 1));
  if (currentEndIso && currentEndIso >= todayIso) return shiftDateIso(currentEndIso, n);
  return inclusiveEndDateIso(todayIso, n);
}

/** 로컬 달력 자정 */
export function startOfLocalDay(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** 로컬 다음날 자정 (당일 조회 exclusive end) */
export function startOfNextLocalDay(now: Date = new Date()): Date {
  const d = startOfLocalDay(now);
  d.setDate(d.getDate() + 1);
  return d;
}

/** 로컬 기준 이번 주 월요일 YYYY-MM-DD */
export function weekStartIsoLocal(now: Date = new Date()): string {
  const d = startOfLocalDay(now);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return formatIsoDateLocal(d);
}

function formatDateParts(year: number, month: number, day: number): string {
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function toInstant(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/** IANA timezone. 없거나 유효하지 않으면 기존 기본 timezone 정책. */
export function resolveIanaTimezone(timezone?: string | null): string {
  const trimmed = timezone?.trim();
  if (!trimmed) return DEFAULT_LOCATION_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: trimmed }).format(new Date());
    return trimmed;
  } catch {
    return DEFAULT_LOCATION_TIMEZONE;
  }
}

function timezoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? '0';
  const asUtc = Date.UTC(
    Number(read('year')),
    Number(read('month')) - 1,
    Number(read('day')),
    Number(read('hour')),
    Number(read('minute')),
    Number(read('second'))
  );
  return asUtc - instant.getTime();
}

/** UTC instant → location timezone 기준 영업일 YYYY-MM-DD. UTC 날짜와 섞지 않는다. */
export function businessDateInTimezone(
  instant: Date | string = new Date(),
  timezone?: string | null
): string {
  const date = toInstant(instant);
  if (Number.isNaN(date.getTime())) {
    return typeof instant === 'string' ? instant.slice(0, 10) : '';
  }
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: resolveIanaTimezone(timezone),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function businessTimeInTimezone(
  instant: Date | string,
  timezone?: string | null
): string {
  const date = toInstant(instant);
  if (Number.isNaN(date.getTime())) {
    return typeof instant === 'string' ? instant.slice(11, 16) : '';
  }
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: resolveIanaTimezone(timezone),
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/** location 벽시계 시각을 UTC instant 로 변환 */
export function instantFromBusinessLocal(
  businessDate: string,
  time: string,
  timezone?: string | null
): Date {
  const tz = resolveIanaTimezone(timezone);
  const clock = time.length === 5 ? `${time}:00` : time;
  const utcGuess = Date.parse(`${businessDate}T${clock}Z`);
  if (Number.isNaN(utcGuess)) return new Date(NaN);
  let utc = utcGuess - timezoneOffsetMs(new Date(utcGuess), tz);
  const adjusted = timezoneOffsetMs(new Date(utc), tz);
  if (adjusted !== timezoneOffsetMs(new Date(utcGuess), tz)) {
    utc = utcGuess - adjusted;
  }
  return new Date(utc);
}

/** YYYY-MM-DD 형식의 생년월일에서 만 나이를 계산한다 (기준일 미지정 시 로컬 오늘). */
export function calculateFullAge(
  birthDate?: string | null,
  referenceDateIso?: string
): number | null {
  if (!birthDate) return null;
  const ymd = birthDate.trim().slice(0, 10);
  const bMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!bMatch) return null;
  const bYear = Number(bMatch[1]);
  const bMonth = Number(bMatch[2]);
  const bDay = Number(bMatch[3]);
  const bDate = new Date(bYear, bMonth - 1, bDay);
  if (
    bDate.getFullYear() !== bYear ||
    bDate.getMonth() !== bMonth - 1 ||
    bDate.getDate() !== bDay
  ) {
    return null;
  }

  const refYmd = (referenceDateIso ?? todayIsoLocal()).trim().slice(0, 10);
  const rMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(refYmd);
  if (!rMatch) return null;
  const rYear = Number(rMatch[1]);
  const rMonth = Number(rMatch[2]);
  const rDay = Number(rMatch[3]);

  let age = rYear - bYear;
  if (rMonth < bMonth || (rMonth === bMonth && rDay < bDay)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

/** 생년월일을 `YYYY-MM-DD (만 N세)` 형태로 포맷한다. */
export function formatBirthDateWithAge(
  birthDate?: string | null,
  referenceDateIso?: string
): string {
  if (!birthDate || !birthDate.trim()) return '';
  const trimmed = birthDate.trim();
  const ymd = trimmed.slice(0, 10);
  const age = calculateFullAge(ymd, referenceDateIso);
  return age !== null ? `${ymd} (만 ${age}세)` : trimmed;
}

/** 생년월일에서 `만 N세` 배지 문자열을 반환한다. 유효하지 않으면 null. */
export function formatAgeBadge(
  birthDate?: string | null,
  referenceDateIso?: string
): string | null {
  const age = calculateFullAge(birthDate, referenceDateIso);
  return age !== null ? `만 ${age}세` : null;
}

/** YYYY-MM-DD 문자열에서 일자(1~31)를 추출한다. */
export function dayOfMonthFromIso(dateIso?: string | null, fallback = 10): number {
  const m = /^\d{4}-\d{2}-(\d{2})/.exec((dateIso || '').trim());
  if (!m) return fallback;
  const day = Number(m[1]);
  return day >= 1 && day <= 31 ? day : fallback;
}

/** YYYY-MM 연월의 실제 말일(28~31)을 반환한다. */
export function lastDayOfYearMonth(yearMonth: string): number {
  const m = /^(\d{4})-(\d{2})$/.exec(yearMonth.trim());
  if (!m) return 28;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return 28;
  return new Date(year, month, 0).getDate();
}

/**
 * ISO/timestamptz 문자열을 브라우저 로컬 시각 `YYYY-MM-DD HH:mm` 형식으로 변환한다.
 * 타임존 오프셋(`Z` 또는 `+HH:mm`)이 없는 로컬 벽시계 문자열은 그대로 `YYYY-MM-DD HH:mm`으로 정규화한다.
 */
export function formatLocalDateTimeDisplay(
  isoDateTime?: string | null,
  fallback = '-'
): string {
  if (!isoDateTime || !isoDateTime.trim()) return fallback;
  const raw = isoDateTime.trim();
  const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  if (!hasOffset) {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(raw);
    if (m) return `${m[1]} ${m[2]}`;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw.slice(0, 16).replace('T', ' ');
  }
  const ymd = formatIsoDateLocal(parsed);
  const hh = String(parsed.getHours()).padStart(2, '0');
  const mm = String(parsed.getMinutes()).padStart(2, '0');
  return `${ymd} ${hh}:${mm}`;
}

export interface CountdownFormatOptions {
  /** 0초 도달 시 표시할 문자열 (기본 `'00:00'`) */
  zeroLabel?: string;
  /** 1시간 미만일 때도 항상 `HH:mm:ss`로 표시할지 여부 */
  alwaysShowHours?: boolean;
}

/**
 * 목표 시각까지의 남은 시간을 `HH:mm:ss` 또는 `mm:ss` 카운트다운 문자열로 포맷한다.
 */
export function formatRemainingCountdown(
  targetIso: string | null | undefined,
  nowMs: number,
  options?: CountdownFormatOptions
): string | null {
  if (!targetIso) return null;
  const target = new Date(targetIso).getTime();
  if (!Number.isFinite(target)) return null;
  const diffSec = Math.max(0, Math.floor((target - nowMs) / 1000));
  if (diffSec === 0) return options?.zeroLabel ?? '00:00';
  const hh = Math.floor(diffSec / 3600);
  const mm = Math.floor((diffSec % 3600) / 60);
  const ss = diffSec % 60;
  if (hh > 0 || options?.alwaysShowHours) {
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
