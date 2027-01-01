import React, { useEffect, useMemo } from 'react';
import { showToast } from '@/shared/feedback/uiFeedback';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { useStaffScope } from '@/hooks/useStaffScope';
import { usePermissions } from '@/core/auth/usePermissions';
import { useModuleLabels } from '@/core/labels';
import { resolveBookingUi } from './bookingIndustryAdapter';
import { ScheduleService } from '@/core/services/scheduleService';
import { rosterStorage } from '@/capabilities/roster/infrastructure/rosterStorage';
import { settingsStorage } from '@/services/storage/settingsStorage';
import type { Booking } from '@/core/types/schedule';
import { buildSlotOccupancyIndex, getSlotCapacityInfo } from '@/capabilities/scheduling/capacity';
import { isOutsideStaffHours } from '@/capabilities/scheduling/availability/windows';
import { BookingFormModal } from './BookingFormModal';
import { BookingDetailModal } from './BookingDetailModal';
import { BookingChartModal } from './BookingChartModal';
import { BookingListView } from './BookingListView';
import { getConfiguredRooms } from '@/core/organizations/utils/academyRooms';
import {
  findStaffTimeConflict,
  findTreatmentRoomConflict,
} from '@/capabilities/booking/domain/bookingRooms';
import { rescheduleBooking } from '@/capabilities/booking/domain/rescheduleBooking';
import { validateScheduleConstraints } from '@/capabilities/scheduling';
import { cn } from '@/shared/lib/utils';
import { formatLocalDateTimeInput } from '@/shared/utils/localDate';
import { Button, FilterTabs, PageHeader, UnifiedScheduleCalendar, type CalendarEventItem, type CalendarResourceColumn, type CalendarSlotTarget } from '@/shared/components';
import { Calendar, List, Users, Eye, EyeOff, UserCheck } from 'lucide-react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import {
  filterAndSanitizeSchedulesForViewer,
  type ScheduleViewMode,
  type StaffScheduleProfile,
  type ScheduleVisibility,
} from '@/core/schedules/domain/scheduleVisibilityEngine';
import { executeBookingCreate } from './executeBookingCreate';
import { mergeScopedBookingsWithInbox, useBookingFilters } from './useBookingFilters';
import { useBookingForm } from './useBookingForm';
import { useBookingCalendarActions } from './useBookingCalendarActions';
import {
  defaultBookingLifecycleCatalog,
  loadBookingLifecycleCatalog,
  type BookingLifecycleCatalog,
} from '@/core/policies/bookingLifecycleService';

export const BookingCalendarView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { industry, isOwner, isAdmin, isStaff } = usePermissions();
  const { currentOrganization } = useOrganization();
  const labels = useModuleLabels();
  const bookingUi = resolveBookingUi(industry);
  const [bookingLifecycle, setBookingLifecycle] = React.useState<BookingLifecycleCatalog>(
    () => defaultBookingLifecycleCatalog()
  );

  React.useEffect(() => {
    let cancelled = false;
    void loadBookingLifecycleCatalog(currentOrganization?.id).then((catalog) => {
      if (!cancelled) setBookingLifecycle(catalog);
    });
    return () => {
      cancelled = true;
    };
  }, [currentOrganization?.id]);
  const appointment = bookingUi.flow === 'appointmentCards';
  const classSlots = bookingUi.flow === 'classSlots';
  const staffLabel = labels.staff.singular;
  const customerLabel = labels.customer.singular;
  const serviceLabel = labels.service.management;
  const accentBtn = bookingUi.calendarAccentBtn;
  const accentTab = bookingUi.calendarAccentTab;
  const accentText = bookingUi.calendarAccentText;
  const refreshKey = useStorageRefresh('bookings');
  const { isScoped, staffId, scopeMembers } = useStaffScope();

  // 동료 스케줄 상호 조회 / 오버레이 필터 모드
  const [scheduleScopeMode, setScheduleScopeMode] = React.useState<ScheduleViewMode>(
    isScoped ? 'my_only' : 'all'
  );
  const [selectedStaffIds, setSelectedStaffIds] = React.useState<string[]>([]);

  const form = useBookingForm({ isScoped, staffId });

  const allBookingsRaw = ScheduleService.getBookings();
  const recruitments = ScheduleService.getSlotRecruitments();
  const occupancyIndex = useMemo(
    () => buildSlotOccupancyIndex(allBookingsRaw),
    [allBookingsRaw, refreshKey]
  );

  const instructors = rosterStorage.getTeachers().filter((t) => t.status === 'active');
  const services = ScheduleService.getActiveServiceOfferings();
  const treatmentRooms = useMemo(
    () => getConfiguredRooms(settingsStorage.getSettings()).filter((room) => room.kind === 'treatment'),
    [refreshKey]
  );

  const staffProfiles = useMemo<StaffScheduleProfile[]>(() => {
    return instructors.map((t) => ({
      id: t.id,
      name: t.name,
      organizationId: t.organizationId || currentOrganization?.id || '',
      roleTitle: t.roleTitle || t.specialty,
      defaultVisibility: (t.defaultScheduleVisibility as ScheduleVisibility) || 'PUBLIC',
      color: t.color,
    }));
  }, [instructors, currentOrganization?.id]);

  const processedScheduleItems = useMemo(() => {
    return filterAndSanitizeSchedulesForViewer<Booking>({
      viewer: {
        id: staffId,
        role: isOwner ? 'owner' : isAdmin ? 'admin' : isStaff ? 'staff' : 'customer',
        organizationId: currentOrganization?.id || '',
      },
      schedules: allBookingsRaw,
      staffProfiles,
      viewMode: scheduleScopeMode,
      selectedStaffIds,
      maskCustomerPIIOnPublic: !isOwner && !isAdmin,
    });
  }, [
    staffId,
    isOwner,
    isAdmin,
    isStaff,
    currentOrganization?.id,
    allBookingsRaw,
    staffProfiles,
    scheduleScopeMode,
    selectedStaffIds,
    refreshKey,
  ]);

  const processedMap = useMemo(() => {
    return new Map(processedScheduleItems.map((p) => [p.original.id, p]));
  }, [processedScheduleItems]);

  const allBookings = useMemo(() => {
    const sanitizedList = processedScheduleItems.map((p) => p.sanitized);
    return mergeScopedBookingsWithInbox({
      scoped: sanitizedList,
      allRaw: allBookingsRaw,
      skin: appointment,
      isScoped: scheduleScopeMode === 'my_only',
    });
  }, [processedScheduleItems, allBookingsRaw, appointment, scheduleScopeMode]);

  const members = useMemo(
    () =>
      scopeMembers(
        rosterStorage.getStudents().filter((s) => s.status === 'active'),
        allBookingsRaw
      ),
    [allBookingsRaw, scopeMembers, refreshKey]
  );

  const {
    filter,
    setFilter,
    instructorFilter,
    setInstructorFilter,
    instructorTabs,
    filtered,
    presetRecruitments,
    timeFilters,
  } = useBookingFilters({
    skin: appointment,
    isScoped,
    staffId,
    staffLabel,
    instructors,
    allBookings,
    recruitments,
  });

  useEffect(() => {
    if (isScoped && staffId) {
      setInstructorFilter(staffId);
    }
  }, [isScoped, staffId, setInstructorFilter]);

  const selectedService = services.find((s) => s.id === form.serviceId);
  const draftStartsAt = `${form.date}T${form.time}:00`;
  const draftCapacity =
    selectedService &&
    form.resolvedFormStaffId &&
    getSlotCapacityInfo({
      service: selectedService,
      staffId: form.resolvedFormStaffId,
      startsAt: draftStartsAt,
      bookings: allBookingsRaw,
      recruitments,
    });

  const [displayMode, setDisplayMode] = React.useState<'calendar' | 'list'>('calendar');
  const [selectedBookingForDetail, setSelectedBookingForDetail] = React.useState<Booking | null>(null);

  const resourceColumns: CalendarResourceColumn[] = useMemo(() => {
    if (treatmentRooms.length > 0) {
      return treatmentRooms.map((r) => ({
        id: r.id,
        name: r.name,
        category: 'room' as const,
      }));
    }
    return instructors.map((inst) => ({
      id: inst.id,
      name: inst.name,
      category: 'staff' as const,
    }));
  }, [treatmentRooms, instructors]);

  const calendarEvents: CalendarEventItem<Booking>[] = useMemo(() => {
    return allBookings.map((b) => {
      const service =
        services.find((s) => s.id === b.serviceId) ??
        ScheduleService.getServiceOfferings().find((s) => s.id === b.serviceId);
      const capacity =
        service && b.serviceId && b.staffId
          ? getSlotCapacityInfo({
              service,
              staffId: b.staffId,
              startsAt: b.startsAt,
              bookings: allBookingsRaw,
              recruitments,
              occupancyIndex,
            })
          : null;

      const date = b.startsAt.slice(0, 10);
      const startTime = b.startsAt.slice(11, 16);
      const endTime = b.endsAt.slice(11, 16);
      const proc = processedMap.get(b.id);
      const isEditable = proc ? proc.canEdit : (!isScoped || b.staffId === staffId);
      const isInactive = b.status === 'completed' || b.status === 'cancelled';
      const colorTheme = proc?.colorTheme || (appointment ? 'rose' : 'teal');
      const title = proc?.displayTitle || b.customerName;
      const subtitle =
        proc?.displaySubtitle ||
        `${b.serviceName || bookingUi.sessionNoun || '예약'} · ${b.staffName || `${staffLabel} 미지정`}${b.roomName ? ` · ${b.roomName}` : ''}`;

      return {
        id: b.id,
        title,
        subtitle,
        date,
        startTime,
        endTime,
        staffId: b.staffId,
        staffName: b.staffName,
        roomId: b.roomId,
        roomName: b.roomName,
        status: b.status,
        colorTheme,
        isDraggable: isEditable && !isInactive,
        isResizable: isEditable && !isInactive,
        capacity: capacity
          ? {
              current: capacity.occupied,
              max: capacity.maxCapacity,
              isClosed: capacity.isClosed,
            }
          : undefined,
        raw: b,
      };
    });
  }, [
    allBookings,
    processedMap,
    services,
    allBookingsRaw,
    recruitments,
    occupancyIndex,
    isScoped,
    staffId,
    appointment,
    bookingUi.sessionNoun,
    staffLabel,
  ]);

  const handleCalendarEventMove = async (
    event: CalendarEventItem<Booking>,
    target: CalendarSlotTarget
  ) => {
    if (!target.date || !target.startTime) return false;
    const duration =
      new Date(event.raw.endsAt).getTime() - new Date(event.raw.startsAt).getTime();
    const startsAt = `${target.date}T${target.startTime}:00`;
    const endsAt = formatLocalDateTimeInput(
      new Date(new Date(startsAt).getTime() + Math.max(duration, 30 * 60 * 1000)),
      true
    );

    // 3중 제약조건 사전 검증 (직원 근무표, 룸 중복, 고객 수강권)
    const constraintCheck = validateScheduleConstraints(
      {
        bookingId: event.id,
        memberId: event.raw.customerId,
        staffId: target.staffId ?? event.staffId,
        roomId: target.roomId ?? event.roomId,
        date: target.date,
        startTime: target.startTime,
        endTime: endsAt.slice(11, 16),
      },
      {
        existingBookings: allBookingsRaw.map((b) => ({
          id: b.id,
          memberId: b.customerId,
          staffId: b.staffId,
          roomId: b.roomId,
          date: b.startsAt.slice(0, 10),
          startTime: b.startsAt.slice(11, 16),
          endTime: b.endsAt.slice(11, 16),
          status:
            b.status === 'cancelled' || b.status === 'no_show'
              ? 'cancelled'
              : b.status === 'confirmed' || b.status === 'completed'
                ? 'confirmed'
                : 'pending',
        })),
        allowWarningPass: true,
      }
    );

    if (!constraintCheck.isValid && constraintCheck.violations.length > 0) {
      const topViolation = constraintCheck.violations[0];
      showToast(`[일정 변경 불가] ${topViolation.message}`, 'warning');
      return false;
    }

    const result = rescheduleBooking({
      bookingId: event.id,
      startsAt,
      endsAt,
      staffId: target.staffId ?? event.staffId,
      roomId: target.roomId ?? event.roomId,
    });

    if (!result.ok) {
      if (result.message) showToast(result.message, 'warning');
      return false;
    }
    showToast('예약 일정을 변경했습니다.', 'success');
    return true;
  };

  const handleCalendarEventResize = async (
    event: CalendarEventItem<Booking>,
    target: { endTime: string }
  ) => {
    const date = event.date || event.raw.startsAt.slice(0, 10);
    const startsAt = event.raw.startsAt;
    const endsAt = `${date}T${target.endTime}:00`;

    const result = rescheduleBooking({
      bookingId: event.id,
      startsAt,
      endsAt,
    });

    if (!result.ok) {
      if (result.message) showToast(result.message, 'warning');
      return false;
    }
    showToast('예약 이용 시간을 변경했습니다.', 'success');
    return true;
  };

  const handleCalendarSlotClick = (slot: CalendarSlotTarget) => {
    form.openCreateModalWithSlot({
      date: slot.date,
      time: slot.startTime,
      staffId: slot.staffId,
      roomId: slot.roomId,
    });
  };

  const memberRemaining = form.memberId
    ? ScheduleService.getCustomerRemainingSessions(form.memberId)
    : null;

  useEffect(() => {
    if (!classSlots || !selectedService) return;
    form.setSlotCapacity(
      String(draftCapacity ? draftCapacity.maxCapacity : selectedService.maxCapacity || 1)
    );
  }, [
    classSlots,
    selectedService?.id,
    selectedService?.maxCapacity,
    draftCapacity?.maxCapacity,
    form.resolvedFormStaffId,
    draftStartsAt,
  ]);

  const saveSlotCapacity = (
    serviceIdValue: string,
    staffIdValue: string,
    startsAt: string,
    nextValue: number
  ) => {
    const service =
      services.find((item) => item.id === serviceIdValue) ??
      ScheduleService.getServiceOfferings().find((item) => item.id === serviceIdValue);
    if (!service) return false;
    const occupied = getSlotCapacityInfo({
      service,
      staffId: staffIdValue,
      startsAt,
      bookings: ScheduleService.getBookings(),
      recruitments: ScheduleService.getSlotRecruitments(),
    }).occupied;
    if (nextValue < occupied) {
      showToast('현재 모인 인원보다 작게 줄일 수 없습니다.', 'warning');
      return false;
    }
    ScheduleService.setSlotRecruitmentCapacity(serviceIdValue, staffIdValue, startsAt, nextValue);
    return true;
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classSlots && !appointment) {
      showToast('이 업종에는 예약 규칙이 없어 등록할 수 없습니다.', 'warning');
      return;
    }
    const result = executeBookingCreate({
      skin: appointment,
      form: form.snapshot(),
      members,
      services,
      instructors,
      treatmentRooms,
      labels: {
        customer: customerLabel,
        staff: staffLabel,
        service: serviceLabel,
      },
      getBookings: () => ScheduleService.getBookings(),
      getRecruitments: () => ScheduleService.getSlotRecruitments(),
      getStaffHours: () => settingsStorage.getSettings().staffHours,
      remainingSessions: (id) => ScheduleService.getCustomerRemainingSessions(id),
      applySlotCapacity: (svcId, stId, starts, next) =>
        saveSlotCapacity(svcId, stId, starts, next),
      saveBooking: (payload) => {
        ScheduleService.saveBooking({
          ...payload,
          status: 'scheduled',
          requestedBy: 'staff',
        });
      },
    });

    if (result.ok === false) {
      if (result.message) showToast(result.message, 'warning');
      return;
    }
    showToast(`${result.staffName} ${staffLabel} 예약이 등록되었습니다.`, 'success');
    form.closeCreateModal();
  };

  const assignCustomerRequest = (
    booking: Booking,
    patch: { staffId?: string; roomId?: string }
  ) => {
    const nextStaffId = patch.staffId !== undefined ? patch.staffId : booking.staffId || '';
    const nextRoomId = patch.roomId !== undefined ? patch.roomId : booking.roomId || '';
    const instructor = instructors.find((t) => t.id === nextStaffId);
    const room = treatmentRooms.find((item) => item.id === nextRoomId);
    const service =
      services.find((s) => s.id === booking.serviceId) ??
      ScheduleService.getServiceOfferings().find((s) => s.id === booking.serviceId);

    if (isScoped && staffId && nextStaffId && nextStaffId !== staffId) {
      showToast('본인 예약으로만 가져갈 수 있습니다.', 'warning');
      return;
    }

    if (
      instructor &&
      isOutsideStaffHours({
        staffId: instructor.id,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        windows: settingsStorage.getSettings().staffHours,
      })
    ) {
      showToast(`${instructor.name} 근무시간이 아닙니다.`, 'warning');
      return;
    }

    if (instructor) {
      const staffConflict = findStaffTimeConflict({
        staffId: instructor.id,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        bookings: ScheduleService.getBookings(),
        ignoreId: booking.id,
      });
      if (staffConflict) {
        showToast(`${instructor.name}은 이 시간에 이미 예약이 있습니다.`, 'warning');
        return;
      }
    }

    if (instructor && service) {
      const capacity = getSlotCapacityInfo({
        service,
        staffId: instructor.id,
        startsAt: booking.startsAt,
        bookings: ScheduleService.getBookings().filter((item) => item.id !== booking.id),
        recruitments: ScheduleService.getSlotRecruitments(),
      });
      if (capacity.isClosed) {
        showToast('선택한 관리사 시간대는 배정할 수 없습니다.', 'warning');
        return;
      }
    }

    if (room) {
      const conflict = findTreatmentRoomConflict({
        roomId: room.id,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        bookings: ScheduleService.getBookings(),
        ignoreId: booking.id,
      });
      if (conflict) {
        showToast(`${room.name}은 이 시간에 이미 예약되어 있습니다.`, 'warning');
        return;
      }
    }

    ScheduleService.saveBooking({
      ...booking,
      staffId: instructor?.id,
      staffName: instructor?.name,
      roomId: room?.id,
      roomName: room?.name,
    });
    showToast('신청 배정을 저장했습니다.', 'success');
  };

  const {
    handleLegacyReschedule,
    promoteWaitlist,
    updateStatus,
    completeClass,
    setGroupCapacity,
    toggleGroupClosed,
    saveCapacityOnly,
    toggleRecruitment,
  } = useBookingCalendarActions({
    appointment,
    bookingUi,
    bookingLifecycle,
    currentOrganizationId: currentOrganization?.id,
    currentOrganizationSettings: currentOrganization?.settings,
    treatmentRooms,
    services,
    staffLabel,
    serviceLabel,
    resolvedFormStaffId: form.resolvedFormStaffId,
    formServiceId: form.serviceId,
    formSlotCapacity: form.slotCapacity,
    draftStartsAt,
    saveSlotCapacity,
    getStudentPhone: (customerId) =>
      rosterStorage.getStudents().find((item) => item.id === customerId)?.phone,
    isOutsideStaffHoursForBooking: ({ staffId: bookingStaffId, startsAt, endsAt }) =>
      isOutsideStaffHours({
        staffId: bookingStaffId,
        startsAt,
        endsAt,
        windows: settingsStorage.getSettings().staffHours,
      }),
    getSlotCapacityClosedManually: ({ service, staffId: bookingStaffId, startsAt }) =>
      getSlotCapacityInfo({
        service,
        staffId: bookingStaffId,
        startsAt,
        bookings: allBookingsRaw,
        recruitments,
      }).closedManually,
  });

  const headerActions = (
    <div className="flex items-center gap-2 flex-wrap">
      <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 text-xs font-bold text-slate-600">
        <Button
          type="button"
          variant={displayMode === 'calendar' ? 'outline' : 'ghost'}
          size="sm"
          onClick={() => setDisplayMode('calendar')}
          leftIcon={<Calendar className="w-4 h-4" />}
          className={displayMode === 'calendar' ? 'bg-white text-slate-700 shadow-2xs font-extrabold border-transparent' : ''}
        >
          캘린더
        </Button>
        <Button
          type="button"
          variant={displayMode === 'list' ? 'outline' : 'ghost'}
          size="sm"
          onClick={() => setDisplayMode('list')}
          leftIcon={<List className="w-4 h-4" />}
          className={displayMode === 'list' ? 'bg-white text-slate-700 shadow-2xs font-extrabold border-transparent' : ''}
        >
          목록
        </Button>
      </div>
      <Button
        type="button"
        onClick={() => {
          if (!classSlots && !appointment) {
            showToast('이 업종에는 예약 규칙이 없어 등록할 수 없습니다.', 'warning');
            return;
          }
          form.openCreateModal();
        }}
        className={`${displayMode === 'calendar' ? 'hidden lg:inline-flex' : 'inline-flex'} ${accentBtn}`}
      >
        + 예약 등록
      </Button>
    </div>
  );

  return (
    <div className={embedded ? 'space-y-4 pb-2' : 'space-y-4 pb-4 max-w-7xl mx-auto'}>
      {!embedded ? (
        <PageHeader
          icon={<span className="text-xl">📅</span>}
          iconClassName="text-teal-600"
          title={labels.schedule.management}
          description={`${staffLabel}별로 같은 시간이라도 따로 예약·정원·모집 마감됩니다`}
          actions={headerActions}
        />
      ) : (
        <div className="flex justify-end">{headerActions}</div>
      )}

      {/* 동료 스케줄 상호 조회 및 가시성 제어 필터 바 (목록 모드) */}
      {displayMode === 'list' && (
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-slate-50 text-slate-800 flex items-center justify-center font-bold">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-800">동료 스케줄 조회 범위</span>
              <span className="text-[11px] text-slate-400 ml-1.5 hidden sm:inline">
                (공개 일정 및 바쁨 상태 자동 동기화)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl flex-wrap">
            <Button
              type="button"
              variant={scheduleScopeMode === 'my_only' ? 'outline' : 'ghost'}
              size="sm"
              onClick={() => {
                setScheduleScopeMode('my_only');
              }}
              leftIcon={<UserCheck className="w-3.5 h-3.5" />}
              className={scheduleScopeMode === 'my_only' ? 'bg-white text-slate-700 shadow-2xs border-transparent' : ''}
            >
              내 일정만 보기
            </Button>
            <Button
              type="button"
              variant={scheduleScopeMode === 'all' ? 'outline' : 'ghost'}
              size="sm"
              onClick={() => {
                setScheduleScopeMode('all');
              }}
              leftIcon={<Eye className="w-3.5 h-3.5" />}
              className={scheduleScopeMode === 'all' ? 'bg-white text-slate-700 shadow-2xs border-transparent' : ''}
            >
              전체 동료 일정 함께 보기
            </Button>
            <Button
              type="button"
              variant={scheduleScopeMode === 'custom_staff' ? 'outline' : 'ghost'}
              size="sm"
              onClick={() => {
                setScheduleScopeMode('custom_staff');
              }}
              leftIcon={<Users className="w-3.5 h-3.5" />}
              className={scheduleScopeMode === 'custom_staff' ? 'bg-white text-slate-700 shadow-2xs border-transparent' : ''}
            >
              직원 다중 선택
              {selectedStaffIds.length > 0 && ` (${selectedStaffIds.length}명)`}
            </Button>
          </div>
        </div>

        {/* 특정 직원 다중 선택 칩 영역 */}
        {scheduleScopeMode === 'custom_staff' && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">표시할 직원:</span>
            {instructors.map((inst) => {
              const isSelected = selectedStaffIds.includes(inst.id);
              return (
                <Button
                  key={inst.id}
                  type="button"
                  variant={isSelected ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => {
                    setSelectedStaffIds((prev) =>
                      isSelected ? prev.filter((id) => id !== inst.id) : [...prev, inst.id]
                    );
                  }}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-slate-400'
                    }`}
                  />
                  <span>{inst.name}</span>
                  {inst.roleTitle && (
                    <span
                      className={`text-[10px] ${
                        isSelected ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      ({inst.roleTitle})
                    </span>
                  )}
                </Button>
              );
            })}
            {instructors.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (selectedStaffIds.length === instructors.length) {
                    setSelectedStaffIds([]);
                  } else {
                    setSelectedStaffIds(instructors.map((i) => i.id));
                  }
                }}
                className="text-slate-800 hover:underline font-bold ml-1.5"
              >
                {selectedStaffIds.length === instructors.length ? '전체 해제' : '전체 선택'}
              </Button>
            )}
          </div>
        )}
      </div>
      )}

      {displayMode === 'calendar' ? (
        <UnifiedScheduleCalendar<Booking>
          mode="appointment_timeline"
          availableViews={['month', 'week', '3day', 'day', 'agenda', 'timeline']}
          events={calendarEvents}
          resources={resourceColumns}
          onEventMove={handleCalendarEventMove}
          onEventResize={handleCalendarEventResize}
          onSlotClick={handleCalendarSlotClick}
          onEventClick={(ev) => setSelectedBookingForDetail(ev.raw)}
          onQuickCreate={(slot) => {
            if (!classSlots && !appointment) {
              showToast('이 업종에는 예약 규칙이 없어 등록할 수 없습니다.', 'warning');
              return;
            }
            if (slot?.date) {
              handleCalendarSlotClick(slot);
            } else {
              form.openCreateModal();
            }
          }}
          quickCreateLabel="예약 등록"
          sidebarContent={
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-600" />
                  동료 스케줄 필터
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                <Button
                  type="button"
                  variant={scheduleScopeMode === 'my_only' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setScheduleScopeMode('my_only')}
                  leftIcon={<UserCheck className="w-3.5 h-3.5 shrink-0" />}
                  className="justify-start"
                >
                  내 일정만 보기
                </Button>
                <Button
                  type="button"
                  variant={scheduleScopeMode === 'all' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setScheduleScopeMode('all')}
                  leftIcon={<Eye className="w-3.5 h-3.5 shrink-0" />}
                  className={scheduleScopeMode === 'all' ? 'justify-start bg-blue-600 border-blue-600 hover:bg-blue-700' : 'justify-start'}
                >
                  전체 동료 함께 보기
                </Button>
                <Button
                  type="button"
                  variant={scheduleScopeMode === 'custom_staff' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setScheduleScopeMode('custom_staff')}
                  className="justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    직원 다중 선택
                  </span>
                  {selectedStaffIds.length > 0 && (
                    <span className="text-[10px] opacity-80">{selectedStaffIds.length}명</span>
                  )}
                </Button>
              </div>
              {scheduleScopeMode === 'custom_staff' && (
                <div className="pt-2 border-t border-slate-100 space-y-1 max-h-48 overflow-y-auto">
                  {instructors.map((inst) => {
                    const isSelected = selectedStaffIds.includes(inst.id);
                    return (
                      <Button
                        key={inst.id}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedStaffIds((prev) =>
                            isSelected ? prev.filter((id) => id !== inst.id) : [...prev, inst.id]
                          );
                        }}
                        className={`w-full justify-start ${
                          isSelected
                            ? 'bg-blue-50 text-blue-900 border-blue-200'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isSelected ? 'bg-blue-600' : 'bg-slate-300'
                          }`}
                        />
                        <span className="truncate flex-1 text-left">{inst.name}</span>
                        {inst.roleTitle && (
                          <span className="text-[10px] text-slate-400 shrink-0">{inst.roleTitle}</span>
                        )}
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>
          }
        />
      ) : (
        <>
          {!isScoped && instructors.length > 0 && (
            <FilterTabs
              tabs={instructorTabs}
              active={instructorFilter}
              onChange={setInstructorFilter}
              activeClassName={accentTab}
            />
          )}

          <FilterTabs
            tabs={timeFilters}
            active={filter}
            onChange={setFilter}
            activeClassName={accentTab}
          />

      <BookingListView
        classSlots={classSlots}
        appointment={appointment}
        filtered={filtered}
        allBookingsRaw={allBookingsRaw}
        services={services}
        recruitments={recruitments}
        presetRecruitments={presetRecruitments}
        getSlotCapacity={({ service, staffId: slotStaffId, startsAt }) =>
          getSlotCapacityInfo({
            service,
            staffId: slotStaffId,
            startsAt,
            bookings: allBookingsRaw,
            recruitments,
            occupancyIndex,
          })
        }
        instructors={instructors}
        treatmentRooms={treatmentRooms}
        isScoped={isScoped}
        staffId={staffId}
        staffLabel={staffLabel}
        accentText={accentText}
        statusConfirmBtnClass={bookingUi.statusConfirmBtnClass}
        onSetGroupCapacity={setGroupCapacity}
        onToggleGroupClosed={toggleGroupClosed}
        onUpdateStatus={updateStatus}
        onCompleteClass={completeClass}
        onPromoteWaitlist={promoteWaitlist}
        onLegacyReschedule={handleLegacyReschedule}
        onToggleRecruitment={toggleRecruitment}
        onAssignCustomerRequest={assignCustomerRequest}
        onOpenChart={form.openChart}
      />
        </>
      )}

      <BookingDetailModal
        booking={selectedBookingForDetail}
        staffLabel={staffLabel}
        appointment={appointment}
        statusConfirmBtnClass={bookingUi.statusConfirmBtnClass}
        onClose={() => setSelectedBookingForDetail(null)}
        onPromoteWaitlist={promoteWaitlist}
        onUpdateStatus={updateStatus}
      />

      <BookingFormModal
        isOpen={form.isModalOpen}
        onClose={form.closeCreateModal}
        skin={appointment}
        isScoped={isScoped}
        staffLabel={staffLabel}
        customerLabel={customerLabel}
        serviceLabel={serviceLabel}
        accentBtn={accentBtn}
        instructors={instructors}
        members={members}
        memberRemainingLabel={(id) =>
          ` (잔여 ${ScheduleService.getCustomerRemainingSessions(id)}회)`
        }
        memberRemaining={memberRemaining}
        services={services}
        treatmentRooms={treatmentRooms}
        formStaffId={form.formStaffId}
        onFormStaffIdChange={form.setFormStaffId}
        resolvedFormStaffId={form.resolvedFormStaffId}
        memberId={form.memberId}
        onMemberIdChange={form.setMemberId}
        serviceId={form.serviceId}
        onServiceIdChange={form.setServiceId}
        date={form.date}
        onDateChange={form.setDate}
        time={form.time}
        onTimeChange={form.setTime}
        slotCapacity={form.slotCapacity}
        onSlotCapacityChange={form.setSlotCapacity}
        roomId={form.roomId}
        onRoomIdChange={form.setRoomId}
        skinCondition={form.skinCondition}
        onSkinConditionChange={form.setSkinCondition}
        chartNote={form.chartNote}
        onChartNoteChange={form.setChartNote}
        selectedService={selectedService}
        draftCapacity={draftCapacity || undefined}
        visibility={form.visibility}
        onVisibilityChange={form.setVisibility}
        onSaveCapacityOnly={saveCapacityOnly}
        onSubmit={handleCreate}
      />

      <BookingChartModal
        chartTarget={form.chartTarget}
        skinCondition={form.skinCondition}
        chartNote={form.chartNote}
        onSkinConditionChange={form.setSkinCondition}
        onChartNoteChange={form.setChartNote}
        onClose={form.closeChart}
      />
    </div>
  );
};
