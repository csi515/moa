import type { ReactNode } from 'react';
import type { AcademyEvent, AcademyEventType, EventVisibility } from '@/core/events';
import type {
  CalendarEventItem,
  CalendarRangeTarget,
  CalendarSlotTarget,
  CalendarViewMode,
} from '@/shared/components/calendar';
import type { Student } from '@/types/customer';
import type { CalendarStaffMember } from './calendarMembersService';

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
  /** 표시할 달력 뷰 목록 (예: ['month', 'week', 'day']) */
  availableViews?: CalendarViewMode[];
  /** 초기 달력 뷰 */
  defaultView?: CalendarViewMode;
  /** 사업장 일정 외 추가 이벤트(예: 정규 레슨/보강) 주입 */
  extraEvents?: (ctx: {
    currentDate: Date;
    currentYear: number;
    currentMonth: number;
  }) => CalendarEventItem<unknown>[];
  /** 추가 이벤트 클릭 시 팝오버 액션 렌더러 */
  renderExtraPopover?: (event: CalendarEventItem<unknown>, close: () => void) => ReactNode;
  /** 빈 슬롯 클릭 동작 커스터마이징 */
  onSlotClickOverride?: (slot: CalendarSlotTarget, defaultOpenEventModal: () => void) => void;
  /** 시간 범위 드래그 선택 동작 커스터마이징 */
  onRangeSelectOverride?: (
    range: CalendarRangeTarget,
    defaultOpenEventModal: () => void
  ) => void;
  /** 상단 필터/액션 영역에 추가 컨트롤 삽입 */
  headerControlsExtra?: ReactNode;
  /** true이면 사업장 일정/공휴일/생일 숨김 (레이어 필터용) */
  hideEventItems?: boolean;
  /** 상단 일정 검색 입력창 숨김 */
  hideSearchFilter?: boolean;
  /** 상단 공개 범위 필터(전체 일정/사업장 공개/내 개인 일정) 숨김 */
  hideVisibilityFilter?: boolean;
  /** 데스크톱 좌측 사이드바 기본 열림 여부 */
  defaultSidebarOpen?: boolean;
  /** 조직 멤버 외 추가 직원/강사 목록 (미연동 강사 등) */
  extraStaffMembers?: CalendarStaffMember[];
  /** 사이드바 직원 체크박스 변경 콜백 */
  onStaffFilterChange?: (ctx: {
    isAll: boolean;
    selectedIds: string[];
    members: CalendarStaffMember[];
  }) => void;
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
  endDate: string;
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
