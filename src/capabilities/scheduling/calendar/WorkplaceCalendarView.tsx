import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useCreate, useDelete, useList, useUpdate } from '@refinedev/core';
import { useInRouterContext, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  Flag,
  Globe,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/core/auth/AuthProvider';
import { usePermissions } from '@/core/auth/usePermissions';
import type { AcademyEvent, AcademyEventType, EventVisibility } from '@/core/events';
import { getPlaceLabel } from '@/core/industry/industryUi';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useStaffScope } from '@/hooks';
import {
  Button,
  FilterTabs,
  Input,
  Modal,
  PageHeader,
  UnifiedScheduleCalendar,
  type CalendarEventItem,
  type CalendarSlotTarget,
} from '@/shared/components';
import { parseDateIso } from '@/shared/components/calendar';
import { PageListSkeleton } from '@/shared/components/ui';
import { useAsyncLock } from '@/shared/hooks';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { todayIsoLocal } from '@/shared/utils/localDate';
import type { Student } from '@/types/customer';
import {
  listCalendarStaffMembers,
  type CalendarStaffMember,
} from './calendarMembersService';
import { holidaysForMonth } from './services/publicHolidayService';
import { StaffFilterContent } from './StaffFilterContent';
import { usePublicHolidays } from './usePublicHolidays';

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

type VisibilityFilter = 'all' | 'public' | 'private';

interface WorkplaceEventRecord extends AcademyEvent {
  isAllDay?: boolean;
  startTime?: string;
  endTime?: string;
  rawMetadata?: Record<string, unknown>;
}

function addOneHourHhmm(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const total = Math.min(23 * 60 + 59, (Number(hStr) || 0) * 60 + (Number(mStr) || 0) + 60);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

const DEFAULT_EVENT_TYPE_OPTIONS: CalendarEventTypeOption[] = [
  { value: 'personal', label: '개인 일정' },
  { value: 'event', label: '행사 · 이벤트' },
  { value: 'vacation', label: '휴무 · 휴가' },
  { value: 'maintenance', label: '시설 · 점검' },
  { value: 'other', label: '기타' },
];

const COLOR_SWATCHES = [
  { hex: '#0f172a', label: '슬레이트' },
  { hex: '#0d9488', label: '틸' },
  { hex: '#0284c7', label: '스카이' },
  { hex: '#059669', label: '에메랄드' },
  { hex: '#d97706', label: '앰버' },
  { hex: '#e11d48', label: '로즈' },
] as const;

function parseStaffParam(raw: string | null): { isAll: boolean; ids: string[] } {
  if (!raw || raw === 'all') return { isAll: true, ids: [] };
  if (raw === 'none') return { isAll: false, ids: [] };
  const ids = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return ids.length > 0 ? { isAll: false, ids } : { isAll: true, ids: [] };
}

function useStaffUrlSync() {
  const inRouter = useInRouterContext();
  // Router 컨텍스트 밖(단독 테스트 등)에서는 로컬 상태로 안전 폴백
  const [fallbackParam, setFallbackParam] = useState<string | null>(null);
  const [searchParams, setSearchParams] = inRouter
    ? // eslint-disable-next-line react-hooks/rules-of-hooks
      useSearchParams()
    : [null, null];

  const rawParam = inRouter ? searchParams?.get('staff') ?? null : fallbackParam;

  const setStaffQuery = useCallback(
    (next: { isAll: boolean; ids: string[] }) => {
      const encoded = next.isAll
        ? null
        : next.ids.length === 0
          ? 'none'
          : next.ids.join(',');

      if (inRouter && setSearchParams) {
        setSearchParams(
          (prev) => {
            const updated = new URLSearchParams(prev);
            if (!encoded) updated.delete('staff');
            else updated.set('staff', encoded);
            return updated;
          },
          { replace: true }
        );
      } else {
        setFallbackParam(encoded);
      }
    },
    [inRouter, setSearchParams]
  );

  return {
    ...parseStaffParam(rawParam),
    setStaffQuery,
  };
}

/**
 * 전 업종 공용 사업장 캘린더.
 * - 사업장 전체 공개('public') 일정과 내 개인 비공개('private') 일정을 함께 관리
 * - 작성자는 원할 때 개인 일정을 사업장에 공개하거나 다시 비공개로 전환 가능
 * - 매장 내 직원 목록(organization_members) 다중 선택 오버레이 및 URL 쿼리(?staff=) 동기화 지원
 */
export const WorkplaceCalendarView: React.FC<WorkplaceCalendarViewProps> = ({
  embedded = false,
  eventTypeOptions = DEFAULT_EVENT_TYPE_OPTIONS,
  defaultEventType = 'personal',
  enableParticipationFee = false,
  participationFeeHint,
  filterVisibleEvents,
  hideBirthdays = false,
}) => {
  const { showToast } = useApp();
  const { user } = useAuth();
  const { currentOrganization } = useOrganization();
  const { industry, isAdmin } = usePermissions();
  const placeLabel = getPlaceLabel(industry);
  const scheduleLabel = `${placeLabel} 일정`;
  const { isScoped, scopeStudents } = useStaffScope();
  const currentUserId = user?.id ?? null;

  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1;
  const selectedDay = currentDate.getDate();
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all');
  const [staffMembers, setStaffMembers] = useState<CalendarStaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);

  const { isAll: isAllStaffSelected, ids: selectedStaffIds, setStaffQuery } = useStaffUrlSync();

  useEffect(() => {
    const orgId = currentOrganization?.id;
    if (!orgId) {
      setStaffMembers([]);
      return;
    }
    let cancelled = false;
    setStaffLoading(true);
    listCalendarStaffMembers(orgId)
      .then((list) => {
        if (!cancelled) setStaffMembers(list);
      })
      .catch(() => {
        if (!cancelled) setStaffMembers([]);
      })
      .finally(() => {
        if (!cancelled) setStaffLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrganization?.id]);

  const staffById = useMemo(
    () => new Map(staffMembers.map((m) => [m.userId, m])),
    [staffMembers]
  );

  const handleSelectAllStaff = useCallback(() => {
    setStaffQuery({ isAll: true, ids: [] });
  }, [setStaffQuery]);

  const handleSelectMineOnly = useCallback(() => {
    if (!currentUserId) return;
    setStaffQuery({ isAll: false, ids: [currentUserId] });
  }, [currentUserId, setStaffQuery]);

  const handleToggleStaff = useCallback(
    (userId: string) => {
      const allIds = staffMembers.map((m) => m.userId);
      const currentSet = isAllStaffSelected ? new Set(allIds) : new Set(selectedStaffIds);
      if (currentSet.has(userId)) {
        currentSet.delete(userId);
      } else {
        currentSet.add(userId);
      }
      if (allIds.length > 0 && allIds.every((id) => currentSet.has(id))) {
        setStaffQuery({ isAll: true, ids: [] });
      } else {
        setStaffQuery({ isAll: false, ids: Array.from(currentSet) });
      }
    },
    [staffMembers, isAllStaffSelected, selectedStaffIds, setStaffQuery]
  );

  const { withLock, isLocked: isMutating } = useAsyncLock();

  const customersList = useList<any>({
    resource: 'customers',
    filters: [{ field: 'status', operator: 'eq', value: 'active' }],
    queryOptions: { enabled: !!currentOrganization?.id && !hideBirthdays },
  });
  const allCustomers =
    (customersList as unknown as { data?: { data?: Student[] } }).data?.data ?? [];
  const customers = useMemo(
    () => (isScoped ? scopeStudents(allCustomers) : allCustomers),
    [allCustomers, isScoped, scopeStudents]
  );

  const eventsList = useList<any>({
    resource: 'events',
    meta: { schema: 'core' },
    queryOptions: { enabled: !!currentOrganization?.id },
  });
  const eventsLoading = Boolean(
    (eventsList as unknown as { isLoading?: boolean }).isLoading
  );
  const rawEvents =
    (eventsList as unknown as { data?: { data?: Record<string, unknown>[] } }).data?.data ?? [];

  const dbEvents = useMemo<WorkplaceEventRecord[]>(
    () =>
      rawEvents.map((r: Record<string, unknown>) => {
        const meta = (r.metadata && typeof r.metadata === 'object' ? r.metadata : {}) as Record<string, unknown>;
        const isAllDay = meta.isAllDay === false && typeof meta.startTime === 'string' && typeof meta.endTime === 'string' ? false : true;
        return {
          id: String(r.id),
          title: String(r.title ?? ''),
          startDate: String(r.start_date ?? ''),
          endDate: r.end_date ? String(r.end_date) : undefined,
          type: ((r.event_type as string) || 'other') as AcademyEventType,
          description: r.description ? String(r.description) : undefined,
          color: r.color ? String(r.color) : '#0f172a',
          participationFee: typeof meta.participationFee === 'number' ? meta.participationFee : undefined,
          participantIds: Array.isArray(meta.participantIds) ? (meta.participantIds as string[]) : undefined,
          ownerUserId: r.owner_user_id ? String(r.owner_user_id) : null,
          visibility: (r.visibility === 'private' ? 'private' : 'public') as EventVisibility,
          isAllDay,
          startTime: typeof meta.startTime === 'string' ? meta.startTime : '09:00',
          endTime: typeof meta.endTime === 'string' ? meta.endTime : '10:00',
          rawMetadata: meta,
        };
      }),
    [rawEvents]
  );

  const visibleEvents = useMemo(() => {
    // 1. 프론트엔드 방어 필터: 비공개 일정은 본인 것만 표시 (DB RLS 이중 방어)
    const privacyFiltered = dbEvents.filter((ev) => {
      if (ev.visibility === 'private') {
        return Boolean(currentUserId && ev.ownerUserId === currentUserId);
      }
      return true;
    });

    // 2. 업종 커스텀 스코프 (예: 피아노 강사 스코프) — 개인 비공개 일정은 항상 보존
    const scoped = filterVisibleEvents
      ? (() => {
          const ownPrivate = privacyFiltered.filter(
            (ev) => ev.visibility === 'private' && ev.ownerUserId === currentUserId
          );
          const publicOnly = privacyFiltered.filter((ev) => ev.visibility !== 'private');
          const allowedPublicIds = new Set(
            filterVisibleEvents(publicOnly, allCustomers, isScoped).map((ev) => ev.id)
          );
          const filteredPublic = publicOnly.filter((ev) => allowedPublicIds.has(ev.id));
          const seen = new Set<string>();
          return [...ownPrivate, ...filteredPublic].filter((ev) => {
            if (seen.has(ev.id)) return false;
            seen.add(ev.id);
            return true;
          });
        })()
      : privacyFiltered;

    // 3. 상단 공개 범위 필터 적용
    const byVisibility =
      visibilityFilter === 'private'
        ? scoped.filter((ev) => ev.visibility === 'private')
        : visibilityFilter === 'public'
          ? scoped.filter((ev) => ev.visibility !== 'private')
          : scoped;

    // 4. 직원 멀티 선택 필터 (?staff= URL 쿼리 동기화)
    if (isAllStaffSelected) return byVisibility;
    const selectedSet = new Set(selectedStaffIds);
    return byVisibility.filter(
      (ev) => Boolean(ev.ownerUserId && selectedSet.has(ev.ownerUserId))
    );
  }, [
    dbEvents,
    currentUserId,
    filterVisibleEvents,
    allCustomers,
    isScoped,
    visibilityFilter,
    isAllStaffSelected,
    selectedStaffIds,
  ]);

  const [searchQuery, setSearchQuery] = useState('');
  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visibleEvents;
    return visibleEvents.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        (ev.description && ev.description.toLowerCase().includes(q))
    );
  }, [visibleEvents, searchQuery]);

  const publicHolidays = usePublicHolidays(currentYear);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<WorkplaceEventRecord | null>(null);
  const [newEvent, setNewEvent] = useState<{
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
  }>({
    title: '',
    startDate: todayIsoLocal(),
    isAllDay: true,
    startTime: '09:00',
    endTime: '10:00',
    type: defaultEventType,
    description: '',
    color: '#0f172a',
    participationFee: 0,
    visibility: defaultEventType === 'personal' ? 'private' : 'public',
  });

  const currentYearMonthStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

  const monthEvents = useMemo(
    () => filteredEvents.filter((e) => e.startDate.startsWith(currentYearMonthStr)),
    [filteredEvents, currentYearMonthStr]
  );

  const monthHolidays = useMemo(
    () => holidaysForMonth(publicHolidays, currentYear, currentMonth),
    [publicHolidays, currentYear, currentMonth]
  );

  const birthdayCustomers = useMemo(() => {
    if (hideBirthdays || visibilityFilter === 'private') return [];
    return customers.filter((s) => {
      if (!s.birthDate) return false;
      const m = parseInt(s.birthDate.split('-')[1], 10);
      return m === currentMonth;
    });
  }, [customers, currentMonth, hideBirthdays, visibilityFilter]);

  type WorkplaceCalendarItem =
    | { kind: 'event'; event: WorkplaceEventRecord }
    | { kind: 'birthday'; student: Student }
    | { kind: 'holiday'; holiday: { date: string; name: string } };

  const calendarEvents: CalendarEventItem<WorkplaceCalendarItem>[] = useMemo(() => {
    const items: CalendarEventItem<WorkplaceCalendarItem>[] = [];

    for (const h of publicHolidays) {
      items.push({
        id: `holiday-${h.date}-${h.name}`,
        title: h.name,
        date: h.date,
        startTime: '00:00',
        endTime: '23:59',
        isAllDay: true,
        colorTheme: 'rose',
        badgeText: '공휴일',
        isDraggable: false,
        isResizable: false,
        raw: { kind: 'holiday', holiday: h },
      });
    }

    for (const s of birthdayCustomers) {
      const bDay = s.birthDate.split('-')[2];
      if (!bDay) continue;
      items.push({
        id: `bday-${s.id}`,
        title: `${s.name} 생일`,
        date: `${currentYearMonthStr}-${bDay.padStart(2, '0')}`,
        startTime: '00:00',
        endTime: '23:59',
        isAllDay: true,
        colorTheme: 'amber',
        badgeText: '생일',
        isDraggable: false,
        isResizable: false,
        raw: { kind: 'birthday', student: s },
      });
    }

    for (const ev of filteredEvents) {
      const ownerMember = ev.ownerUserId ? staffById.get(ev.ownerUserId) : undefined;
      const manageable = canManageEvent(ev);
      const isAllDay = ev.isAllDay !== false;
      items.push({
        id: ev.id,
        title: ev.title,
        subtitle: ev.description,
        description: ev.description,
        date: ev.startDate,
        endDate: ev.endDate,
        startTime: ev.startTime || '09:00',
        endTime: ev.endTime || '10:00',
        isAllDay,
        staffName: ownerMember?.name,
        customHexColor: ownerMember?.color || ev.color || '#0f172a',
        badgeText: ev.visibility === 'private' ? '나만 보기' : '공개',
        isDraggable: manageable,
        isResizable: !isAllDay && manageable,
        raw: { kind: 'event', event: ev },
      });
    }

    return items;
  }, [publicHolidays, birthdayCustomers, currentYearMonthStr, filteredEvents, staffById, currentUserId, isAdmin]);

  const { mutateAsync: createEventAsync } = useCreate() as unknown as {
    mutateAsync: (args: unknown) => Promise<unknown>;
  };
  const { mutateAsync: updateEventAsync } = useUpdate() as unknown as {
    mutateAsync: (args: unknown) => Promise<unknown>;
  };
  const { mutateAsync: deleteEventAsync } = useDelete() as unknown as {
    mutateAsync: (args: unknown) => Promise<unknown>;
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvent.title.trim() || !currentOrganization?.id) return;
    if (!newEvent.isAllDay && newEvent.endTime <= newEvent.startTime) {
      showToast('종료 시간은 시작 시간보다 뒤여야 합니다.', 'warning');
      return;
    }

    void withLock(async () => {
      try {
        const participationFee =
          enableParticipationFee &&
          (newEvent.type === 'concert' || newEvent.type === 'competition')
            ? Number(newEvent.participationFee) || undefined
            : undefined;

        const nextMetadata: Record<string, unknown> = {
          ...(editingEvent?.rawMetadata ?? {}),
          isAllDay: newEvent.isAllDay,
          startTime: newEvent.isAllDay ? '09:00' : newEvent.startTime,
          endTime: newEvent.isAllDay ? '10:00' : newEvent.endTime,
        };
        if (participationFee !== undefined) {
          nextMetadata.participationFee = participationFee;
        } else {
          delete nextMetadata.participationFee;
        }

        if (editingEvent) {
          await updateEventAsync({
            resource: 'events',
            id: editingEvent.id,
            meta: { schema: 'core' },
            values: {
              title: newEvent.title.trim(),
              start_date: newEvent.startDate,
              event_type: newEvent.type,
              description: newEvent.description.trim() || null,
              color: newEvent.color,
              visibility: newEvent.visibility,
              metadata: nextMetadata,
            },
          });
          showToast(`'${newEvent.title.trim()}' 일정이 수정되었습니다.`, 'success');
        } else {
          await createEventAsync({
            resource: 'events',
            meta: { schema: 'core' },
            values: {
              organization_id: currentOrganization.id,
              title: newEvent.title.trim(),
              start_date: newEvent.startDate,
              event_type: newEvent.type,
              description: newEvent.description.trim() || null,
              color: newEvent.color,
              owner_user_id: currentUserId,
              visibility: newEvent.visibility,
              metadata: nextMetadata,
            },
          });
          showToast(
            newEvent.visibility === 'private'
              ? `'${newEvent.title.trim()}' 개인 일정이 등록되었습니다.`
              : `'${newEvent.title.trim()}' 공개 일정이 등록되었습니다.`,
            'success'
          );
        }
        setEditingEvent(null);
        setIsModalOpen(false);
      } catch {
        showToast(editingEvent ? '일정 수정에 실패했습니다.' : '일정 등록에 실패했습니다.', 'error');
      }
    });
  };

  const handleEventMove = async (
    calEv: CalendarEventItem<WorkplaceCalendarItem>,
    target: CalendarSlotTarget
  ): Promise<boolean> => {
    if (calEv.raw.kind !== 'event') return false;
    const ev = calEv.raw.event;
    if (!canManageEvent(ev)) return false;
    try {
      const nextDate = target.date || ev.startDate;
      const nextStartTime = target.startTime ?? ev.startTime ?? '09:00';
      const nextEndTime = target.startTime ? addOneHourHhmm(nextStartTime) : (ev.endTime ?? addOneHourHhmm(nextStartTime));
      const nextIsAllDay = target.startTime ? false : ev.isAllDay !== false;
      await updateEventAsync({
        resource: 'events',
        id: ev.id,
        meta: { schema: 'core' },
        values: {
          start_date: nextDate,
          metadata: {
            ...(ev.rawMetadata ?? {}),
            isAllDay: nextIsAllDay,
            startTime: nextStartTime,
            endTime: nextEndTime,
          },
        },
      });
      showToast('일정이 이동되었습니다.', 'success');
      return true;
    } catch {
      showToast('일정 이동에 실패했습니다.', 'error');
      return false;
    }
  };

  const handleEventResize = async (
    calEv: CalendarEventItem<WorkplaceCalendarItem>,
    target: { endTime: string }
  ): Promise<boolean> => {
    if (calEv.raw.kind !== 'event') return false;
    const ev = calEv.raw.event;
    if (!canManageEvent(ev)) return false;
    try {
      await updateEventAsync({
        resource: 'events',
        id: ev.id,
        meta: { schema: 'core' },
        values: {
          metadata: {
            ...(ev.rawMetadata ?? {}),
            isAllDay: false,
            startTime: ev.startTime ?? '09:00',
            endTime: target.endTime,
          },
        },
      });
      showToast('일정 시간이 변경되었습니다.', 'success');
      return true;
    } catch {
      showToast('일정 시간 변경에 실패했습니다.', 'error');
      return false;
    }
  };

  const handleToggleVisibility = (ev: AcademyEvent) => {
    const nextVisibility: EventVisibility = ev.visibility === 'private' ? 'public' : 'private';
    void withLock(async () => {
      try {
        await updateEventAsync({
          resource: 'events',
          id: ev.id,
          meta: { schema: 'core' },
          values: { visibility: nextVisibility },
        });
        showToast(
          nextVisibility === 'public'
            ? '사업장 전체에 공개되었습니다.'
            : '내 개인 일정(비공개)으로 전환되었습니다.',
          'success'
        );
      } catch {
        showToast('공개 설정 변경에 실패했습니다.', 'error');
      }
    });
  };

  const handleDeleteEvent = (id: string) => {
    void withLock(async () => {
      try {
        await deleteEventAsync({
          resource: 'events',
          id,
          meta: { schema: 'core' },
        });
        showToast('일정이 삭제되었습니다.', 'info');
      } catch {
        showToast('삭제에 실패했습니다.', 'error');
      }
    });
  };

  const canManageEvent = (ev: AcademyEvent): boolean => {
    const isOwner = Boolean(currentUserId && ev.ownerUserId === currentUserId);
    if (ev.visibility === 'private') return isOwner;
    return isOwner || isAdmin;
  };

  const canToggleVisibility = (ev: AcademyEvent): boolean => {
    if (currentUserId && ev.ownerUserId === currentUserId) return true;
    return !ev.ownerUserId && isAdmin;
  };

  const openCreateModal = (opts?: {
    date?: string;
    startTime?: string;
    endTime?: string;
    isAllDay?: boolean;
  }) => {
    const dayStr = String(selectedDay ?? 15).padStart(2, '0');
    const defaultType =
      visibilityFilter === 'private'
        ? 'personal'
        : eventTypeOptions[0]?.value ?? defaultEventType;
    const hasExplicitTime = Boolean(opts?.startTime);
    const startTime = opts?.startTime || '09:00';
    const endTime = opts?.endTime || addOneHourHhmm(startTime);
    setEditingEvent(null);
    setNewEvent({
      title: '',
      startDate: opts?.date || `${currentYearMonthStr}-${dayStr}`,
      isAllDay: opts?.isAllDay ?? !hasExplicitTime,
      startTime,
      endTime,
      type: defaultType,
      description: '',
      color: '#0f172a',
      participationFee: 0,
      visibility:
        visibilityFilter === 'private' || defaultType === 'personal' ? 'private' : 'public',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (ev: WorkplaceEventRecord) => {
    setEditingEvent(ev);
    setNewEvent({
      title: ev.title,
      startDate: ev.startDate,
      isAllDay: ev.isAllDay !== false,
      startTime: ev.startTime || '09:00',
      endTime: ev.endTime || '10:00',
      type: ev.type,
      description: ev.description || '',
      color: ev.color || '#0f172a',
      participationFee: ev.participationFee ?? 0,
      visibility: ev.visibility === 'private' ? 'private' : 'public',
    });
    setIsModalOpen(true);
  };

  const renderEventActions = (ev: WorkplaceEventRecord, afterAction?: () => void) => {
    const isPrivate = ev.visibility === 'private';
    const manageable = canManageEvent(ev);
    const toggleable = canToggleVisibility(ev);
    if (!manageable && !toggleable) return null;

    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {toggleable && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isMutating}
            onClick={() => {
              handleToggleVisibility(ev);
              afterAction?.();
            }}
            leftIcon={
              isPrivate ? (
                <Globe className="w-3.5 h-3.5 text-teal-600" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-600" />
              )
            }
          >
            {isPrivate ? '사업장에 공개하기' : '비공개(개인)로 전환'}
          </Button>
        )}
        {manageable && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isMutating}
            onClick={() => {
              openEditModal(ev);
              afterAction?.();
            }}
            leftIcon={<Pencil className="w-3.5 h-3.5" />}
          >
            수정
          </Button>
        )}
        {manageable && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isMutating}
            onClick={() => {
              handleDeleteEvent(ev.id);
              afterAction?.();
            }}
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
          >
            삭제
          </Button>
        )}
      </div>
    );
  };

  const filterOptions: Array<{ id: VisibilityFilter; label: string }> = [
    { id: 'all', label: '전체 일정' },
    { id: 'public', label: `${placeLabel} 공개` },
    { id: 'private', label: '내 개인 일정' },
  ];

  return (
    <div className={embedded ? 'space-y-4 pb-2 max-w-7xl mx-auto' : 'space-y-4 pb-4 max-w-7xl mx-auto'}>
      {!embedded && (
        <PageHeader
          density="compact"
          icon={<CalendarDays className="w-6 h-6" />}
          title={`${scheduleLabel} 및 캘린더`}
          description="사업장 공용 일정과 내 개인 일정을 관리하고, 원하는 일정만 선택해 공개할 수 있습니다"
          actions={
            <Button
              onClick={() => openCreateModal()}
              size="md"
              leftIcon={<Plus className="w-4 h-4" />}
              className="whitespace-nowrap shrink-0 min-h-[44px] lg:min-h-[40px]"
            >
              일정 등록
            </Button>
          }
        />
      )}

      {eventsLoading ? (
        <PageListSkeleton rows={4} message="일정 로딩" />
      ) : (
        <UnifiedScheduleCalendar<WorkplaceCalendarItem>
          mode="appointment_timeline"
          defaultView="month"
          availableViews={['month', 'week', '3day', 'day', 'agenda']}
          currentDate={currentDate}
          onDateChange={setCurrentDate}
          defaultSidebarOpen={false}
          events={calendarEvents}
          onQuickCreate={(slot) =>
            openCreateModal({
              date: slot?.date,
              startTime: slot?.startTime,
              isAllDay: !slot?.startTime,
            })
          }
          quickCreateLabel="일정 등록"
          onSlotClick={(slot) =>
            openCreateModal({
              date: slot.date,
              startTime: slot.startTime,
              isAllDay: !slot.startTime,
            })
          }
          onRangeSelect={(range) =>
            openCreateModal({
              date: range.startDate,
              startTime: range.startTime,
              endTime: range.endTime,
              isAllDay: false,
            })
          }
          onEventMove={handleEventMove}
          onEventResize={handleEventResize}
          headerExtra={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-44 sm:w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="일정 검색..."
                  aria-label="일정 검색"
                  className="pl-8 h-9 min-h-[36px] text-xs"
                />
              </div>
              <FilterTabs
                tabs={filterOptions}
                active={visibilityFilter}
                onChange={(v: VisibilityFilter) => setVisibilityFilter(v)}
              />
              {embedded && (
                <Button
                  type="button"
                  onClick={() => openCreateModal()}
                  size="sm"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  className="whitespace-nowrap shrink-0 min-h-[36px]"
                >
                  일정 등록
                </Button>
              )}
            </div>
          }
          renderEventPopover={(calEv, close) => {
            if (calEv.raw.kind !== 'event') return null;
            return renderEventActions(calEv.raw.event, close);
          }}
          renderAgendaEventExtra={(calEv) => {
            if (calEv.raw.kind !== 'event') return null;
            return renderEventActions(calEv.raw.event);
          }}
          sidebarContent={
            <div className="space-y-4">
              <StaffFilterContent
                members={staffMembers}
                currentUserId={currentUserId}
                selectedStaffIds={selectedStaffIds}
                isAllSelected={isAllStaffSelected}
                onSelectAll={handleSelectAllStaff}
                onSelectMineOnly={handleSelectMineOnly}
                onToggleStaff={handleToggleStaff}
                loading={staffLoading}
              />

              <div className="border-t border-slate-100 pt-3 space-y-2 max-h-52 overflow-y-auto">
                <p className="text-[11px] font-bold text-slate-500 tabular-nums">
                  {currentMonth}월 전체 · 일정 {monthEvents.length}건
                  {monthHolidays.length > 0 ? ` · 공휴일 ${monthHolidays.length}일` : ''}
                </p>
                {monthHolidays.map((h) => (
                  <Button
                    key={`month-holiday-${h.date}`}
                    type="button"
                    variant="outline"
                    onClick={() => setCurrentDate(parseDateIso(h.date))}
                    className="w-full h-auto justify-start text-left p-2 border-rose-100 bg-rose-50/70 hover:bg-rose-50 min-h-[40px]"
                  >
                    <Flag className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono font-bold text-rose-700 tabular-nums">
                        {h.date.slice(8)}일
                      </span>
                      <p className="font-bold text-xs text-rose-800 truncate">{h.name}</p>
                    </div>
                  </Button>
                ))}
                {monthEvents.length === 0 && monthHolidays.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-2">이달 일정 없음</p>
                ) : (
                  monthEvents.map((ev) => (
                    <Button
                      key={ev.id}
                      type="button"
                      variant="outline"
                      onClick={() => setCurrentDate(parseDateIso(ev.startDate))}
                      className="w-full h-auto justify-start text-left p-2 border-slate-100 bg-slate-50 hover:bg-slate-100/70 min-h-[40px]"
                    >
                      <div
                        className="w-1.5 h-7 rounded-full shrink-0"
                        style={{ backgroundColor: ev.color || '#0f172a' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-mono font-bold text-slate-700 tabular-nums">
                            {ev.startDate.slice(8)}일
                          </span>
                          {ev.visibility === 'private' && (
                            <Lock className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                          )}
                        </div>
                        <p className="font-bold text-xs text-slate-900 truncate">{ev.title}</p>
                      </div>
                    </Button>
                  ))
                )}
              </div>
            </div>
          }
        />
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingEvent ? '일정 수정' : '일정 등록'}>
        <form onSubmit={handleAddEvent} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              공개 범위
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={newEvent.visibility === 'private' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setNewEvent({ ...newEvent, visibility: 'private' })}
                leftIcon={<Lock className="w-3.5 h-3.5" />}
                className="min-h-[44px]"
              >
                나만 보기 (개인)
              </Button>
              <Button
                type="button"
                variant={newEvent.visibility === 'public' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setNewEvent({ ...newEvent, visibility: 'public' })}
                leftIcon={<Globe className="w-3.5 h-3.5" />}
                className={`min-h-[44px] ${newEvent.visibility === 'public' ? 'bg-teal-600 border-teal-600 hover:bg-teal-700' : ''}`}
              >
                사업장 전체 공개
              </Button>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {newEvent.visibility === 'private'
                ? '비공개 일정은 본인만 볼 수 있으며, 등록 후에도 언제든 공개로 전환할 수 있습니다.'
                : '공개 일정은 같은 사업장의 모든 멤버가 캘린더에서 함께 확인할 수 있습니다.'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              일정명 <span className="text-rose-500">*</span>
            </label>
            <Input
              type="text"
              required
              placeholder="예: 개인 미팅, 정기 점검, 매장 행사"
              value={newEvent.title}
              onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
              className="bg-slate-50 focus:bg-white font-bold min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">일정 일자</label>
              <Input
                type="date"
                required
                value={newEvent.startDate}
                onChange={(e) => setNewEvent({ ...newEvent, startDate: e.target.value })}
                className="bg-slate-50 focus:bg-white min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">분류 유형</label>
              <select
                value={newEvent.type}
                onChange={(e) =>
                  setNewEvent({ ...newEvent, type: e.target.value as AcademyEventType })
                }
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none min-h-[44px]"
              >
                {eventTypeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs font-semibold text-slate-700">종일 일정</span>
              <input
                type="checkbox"
                checked={newEvent.isAllDay}
                onChange={(e) => setNewEvent({ ...newEvent, isAllDay: e.target.checked })}
                className="w-4 h-4 accent-teal-600 rounded cursor-pointer"
              />
            </label>
            {!newEvent.isAllDay && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">시작 시간</label>
                  <Input
                    type="time"
                    value={newEvent.startTime}
                    onChange={(e) => setNewEvent({ ...newEvent, startTime: e.target.value })}
                    className="bg-white min-h-[40px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">종료 시간</label>
                  <Input
                    type="time"
                    value={newEvent.endTime}
                    onChange={(e) => setNewEvent({ ...newEvent, endTime: e.target.value })}
                    className="bg-white min-h-[40px]"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              상세 내용 및 장소
            </label>
            <textarea
              rows={2}
              placeholder="장소, 메모, 준비사항 등..."
              value={newEvent.description}
              onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none resize-none"
            />
          </div>

          {enableParticipationFee &&
            (newEvent.type === 'concert' || newEvent.type === 'competition') && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  참가비 (₩) · 월 청구 합산용
                </label>
                <Input
                  type="number"
                  min={0}
                  step={1000}
                  value={newEvent.participationFee || ''}
                  onChange={(e) =>
                    setNewEvent({
                      ...newEvent,
                      participationFee: Number(e.target.value) || 0,
                    })
                  }
                  placeholder="0"
                  className="bg-slate-50 focus:bg-white font-bold min-h-[44px]"
                />
                {participationFeeHint && (
                  <p className="text-[10px] text-slate-400 mt-1">{participationFeeHint}</p>
                )}
              </div>
            )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">표시 색상</label>
            <div className="flex gap-2">
              {COLOR_SWATCHES.map((c) => (
                <Button
                  type="button"
                  variant="ghost"
                  key={c.hex}
                  onClick={() => setNewEvent({ ...newEvent, color: c.hex })}
                  aria-label={c.label}
                  className={`w-8 h-8 min-h-0 p-0 rounded-xl border-2 transition-transform ${
                    newEvent.color === c.hex ? 'scale-110 border-slate-900' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              취소
            </Button>
            <Button type="submit" disabled={isMutating}>
              {isMutating ? '저장 중...' : '저장'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
