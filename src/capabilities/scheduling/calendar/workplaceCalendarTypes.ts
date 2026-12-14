import type { AcademyEvent, AcademyEventType, EventVisibility } from '@/core/events';
import type { Student } from '@/types/customer';

export interface CalendarEventTypeOption {
  value: AcademyEventType;
  label: string;
}

export interface WorkplaceCalendarViewProps {
  embedded?: boolean;
  eventTypeOptions?: CalendarEventTypeOption[];
  defaultEventType?: AcademyEventType;
  enableParticipationFee?: boolean;
  participationFeeHint?: string;
  filterVisibleEvents?: (
    events: AcademyEvent[],
    customers: Student[],
    isScoped: boolean
  ) => AcademyEvent[];
  hideBirthdays?: boolean;
}

export type VisibilityFilter = 'all' | 'public' | 'private';

export interface WorkplaceEventRecord extends AcademyEvent {
  isAllDay?: boolean;
  startTime?: string;
  endTime?: string;
  rawMetadata?: Record<string, unknown>;
}

export interface WorkplaceEventFormState {
  title: string;
  startDate: string;
  isAllDay: boolean;
  startTime: string;
  endTime: string;
  type: AcademyEventType;
  description: string;
  color: string;
  participationFee: number;
  visibility: EventVisibility;
}

export const DEFAULT_EVENT_TYPE_OPTIONS: CalendarEventTypeOption[] = [
  { value: 'personal', label: '개인 일정' },
  { value: 'event', label: '행사 · 이벤트' },
  { value: 'vacation', label: '휴무 · 휴가' },
  { value: 'maintenance', label: '시설 · 점검' },
  { value: 'other', label: '기타' },
];

export const COLOR_SWATCHES = [
  { hex: '#0f172a', label: '슬레이트' },
  { hex: '#0d9488', label: '틸' },
  { hex: '#0284c7', label: '스카이' },
  { hex: '#059669', label: '에메랄드' },
  { hex: '#d97706', label: '앰버' },
  { hex: '#e11d48', label: '로즈' },
] as const;

export function addOneHourHhmm(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const total = Math.min(23 * 60 + 59, (Number(hStr) || 0) * 60 + (Number(mStr) || 0) + 60);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function parseStaffParam(raw: string | null): { isAll: boolean; ids: string[] } {
  if (!raw || raw === 'all') return { isAll: true, ids: [] };
  if (raw === 'none') return { isAll: false, ids: [] };
  const ids = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return ids.length > 0 ? { isAll: false, ids } : { isAll: true, ids: [] };
}
