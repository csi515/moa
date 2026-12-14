import { showToast } from '@/shared/feedback/uiFeedback';
import { ScheduleService } from '@/core/services/scheduleService';
import type { Booking, BookingStatus, ServiceOffering } from '@/core/types/schedule';
import { BOOKING_STATUS_LABEL } from '@/core/schedules/bookingStatusLabel';
import { bookingChangeNotice } from '@/core/schedules/bookingChangeNotice';
import {
  findStaffTimeConflict,
  findTreatmentRoomConflict,
} from '@/capabilities/booking/domain/bookingRooms';
import { rescheduleBooking } from '@/capabilities/booking/domain/rescheduleBooking';
import { notifyBookingChange } from '@/capabilities/booking';
import { formatLocalDateTimeInput } from '@/shared/utils/localDate';
import { enqueueTurnaroundAfterBookingEnd } from '@/capabilities/booking/domain/bookingTurnaroundBridge';
import {
  isBookingSideEffectEnabled,
  type BookingLifecycleCatalog,
} from '@/core/policies/bookingLifecycleService';
import type { resolveBookingUi } from './bookingIndustryAdapter';

export interface UseBookingCalendarActionsParams {
  appointment: boolean;
  bookingUi: ReturnType<typeof resolveBookingUi>;
  bookingLifecycle: BookingLifecycleCatalog;
  currentOrganizationId?: string;
  currentOrganizationSettings?: unknown;
  treatmentRooms: Array<{ id: string; name: string }>;
  services: ServiceOffering[];
  staffLabel: string;
  serviceLabel: string;
  resolvedFormStaffId: string;
  formServiceId: string;
  formSlotCapacity: number | string;
  draftStartsAt: string;
  saveSlotCapacity: (
    serviceId: string,
    staffId: string,
    startsAt: string,
    nextCapacity: number
  ) => boolean;
  getStudentPhone: (customerId: string) => string | undefined;
  isOutsideStaffHoursForBooking: (params: {
    staffId: string;
    startsAt: string;
    endsAt: string;
  }) => boolean;
  getSlotCapacityClosedManually: (params: {
    service: ServiceOffering;
    staffId: string;
    startsAt: string;
  }) => boolean;
}

export function useBookingCalendarActions({
  appointment,
  bookingUi,
  bookingLifecycle,
  currentOrganizationId,
  currentOrganizationSettings,
  treatmentRooms,
  services,
  staffLabel,
  serviceLabel,
  resolvedFormStaffId,
  formServiceId,
  formSlotCapacity,
  draftStartsAt,
  saveSlotCapacity,
  getStudentPhone,
  isOutsideStaffHoursForBooking,
  getSlotCapacityClosedManually,
}: UseBookingCalendarActionsParams) {
  const notifyCustomer = (booking: Booking, title: string, message: string) => {
    if (bookingUi.notifyOnStatus.length === 0) return;
    notifyBookingChange({
      studentId: booking.customerId,
      studentName: booking.customerName,
      parentPhone: getStudentPhone(booking.customerId),
      title,
      message,
      date: booking.startsAt.slice(0, 10),
    });
  };

  const handleLegacyReschedule = (booking: Booking, time: string) => {
    if (!appointment || !time) return;
    const duration = new Date(booking.endsAt).getTime() - new Date(booking.startsAt).getTime();
    const startsAt = `${booking.startsAt.slice(0, 10)}T${time}:00`;
    const endsAt = formatLocalDateTimeInput(
      new Date(new Date(startsAt).getTime() + Math.max(duration, 0)),
      true
    );
    const res = rescheduleBooking({
      bookingId: booking.id,
      startsAt,
      endsAt,
      staffId: booking.staffId,
      staffName: booking.staffName,
      roomId: booking.roomId,
      roomName: booking.roomName,
    });
    if (!res.ok && res.message) {
      showToast(res.message, 'warning');
    } else if (res.ok) {
      showToast('예약 시간을 변경했습니다.', 'success');
    }
  };

  const promoteWaitlist = (booking: Booking) => {
    if (!booking.staffId) {
      showToast('일반 신청으로 올리기 전에 관리사를 배정해 주세요.', 'warning');
      return;
    }
    if (
      isOutsideStaffHoursForBooking({
        staffId: booking.staffId,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
      })
    ) {
      showToast('관리사 근무시간이 아닙니다.', 'warning');
      return;
    }
    const conflict = findStaffTimeConflict({
      staffId: booking.staffId,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      bookings: ScheduleService.getBookings(),
      ignoreId: booking.id,
    });
    if (conflict) {
      showToast('이 시간에 다른 예약이 있어 올릴 수 없습니다.', 'warning');
      return;
    }
    if (booking.roomId) {
      const roomConflict = findTreatmentRoomConflict({
        roomId: booking.roomId,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        bookings: ScheduleService.getBookings(),
        ignoreId: booking.id,
      });
      if (roomConflict) {
        showToast('이 시간에 룸이 이미 예약되어 올릴 수 없습니다.', 'warning');
        return;
      }
    }
    ScheduleService.saveBooking({ ...booking, waitlist: false });
    showToast('대기 신청을 일반 신청으로 올렸습니다.', 'success');
  };

  const updateStatus = async (booking: Booking, status: BookingStatus) => {
    if (appointment && status === 'confirmed' && booking.waitlist) {
      showToast('대기 신청은 일반 신청으로 올린 뒤 확정하세요.', 'warning');
      return;
    }
    if (appointment && status === 'confirmed' && !booking.staffId) {
      showToast('확정 전에 관리사를 배정해 주세요.', 'warning');
      return;
    }
    if (
      appointment &&
      status === 'confirmed' &&
      booking.staffId &&
      isOutsideStaffHoursForBooking({
        staffId: booking.staffId,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
      })
    ) {
      showToast('관리사 근무시간이 아니어서 확정할 수 없습니다.', 'warning');
      return;
    }
    if (appointment && status === 'confirmed' && booking.staffId) {
      const staffConflict = findStaffTimeConflict({
        staffId: booking.staffId,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        bookings: ScheduleService.getBookings(),
        ignoreId: booking.id,
      });
      if (staffConflict) {
        showToast('이 관리사는 해당 시간에 다른 예약이 있어 확정할 수 없습니다.', 'warning');
        return;
      }
    }
    let result: Booking | null;
    try {
      result = await ScheduleService.updateBookingStatus(
        booking.id,
        status,
        bookingUi.consumePassOnNoShow ? { consumeOnNoShow: true } : undefined
      );
    } catch (err) {
      showToast.error(err, '상태 변경에 실패했습니다.');
      return;
    }
    if (!result) {
      const deducting =
        status === 'completed' || (bookingUi.consumePassOnNoShow && status === 'no_show');
      showToast(
        deducting
          ? '이용권 잔여가 없어 완료/결석 처리할 수 없습니다.'
          : '상태 변경에 실패했습니다.',
        'error'
      );
      return;
    }
    if (
      status === 'completed' &&
      currentOrganizationId &&
      (booking.roomId || result.roomId)
    ) {
      const roomId = booking.roomId || result.roomId || '';
      const roomName =
        treatmentRooms.find((room) => room.id === roomId)?.name || roomId || '공간';
      void enqueueTurnaroundAfterBookingEnd({
        organizationId: currentOrganizationId,
        roomId,
        roomName,
        bookingId: booking.id,
        serviceStartAt: booking.startsAt,
        serviceEndAt: booking.endsAt,
        organizationSettings: (currentOrganizationSettings ?? null) as Record<string, unknown> | null,
      }).catch(() => {
        /* 턴어라운드 생성 실패는 예약 완료를 막지 않음 */
      });
    }
    const notice = bookingChangeNotice(booking, status, bookingUi.sessionNoun || '예약');
    const lifecycleAllowsNotify =
      status === 'confirmed'
        ? isBookingSideEffectEnabled(bookingLifecycle, 'confirm', 'notify')
        : status === 'cancelled'
          ? isBookingSideEffectEnabled(bookingLifecycle, 'cancel', 'notify')
          : true;
    const shouldNotify = bookingUi.notifyOnStatus.includes(status) && lifecycleAllowsNotify;
    if (notice && shouldNotify) notifyCustomer(booking, notice.title, notice.message);
    if (status === 'completed' && appointment && !booking.skinCondition && !booking.chartNote) {
      showToast('시술 기록이 없습니다. 고객 상세의 시술 기록에서 작성할 수 있습니다.', 'info');
    } else if (
      (status === 'completed' || (bookingUi.consumePassOnNoShow && status === 'no_show')) &&
      !booking.sessionPassId &&
      !result.sessionPassId
    ) {
      showToast(
        `예약 상태가 '${BOOKING_STATUS_LABEL[status]}'(으)로 변경되었습니다. (이용권 잔여 없음)`,
        'info'
      );
      return;
    } else {
      showToast(`예약 상태가 '${BOOKING_STATUS_LABEL[status]}'(으)로 변경되었습니다.`, 'info');
    }
  };

  const completeClass = async (group: { bookings: Booking[] }) => {
    const targets = group.bookings.filter(
      (booking) => booking.status === 'scheduled' || booking.status === 'confirmed'
    );
    if (targets.length === 0) return;
    let missingPass = 0;
    let blocked = 0;
    for (const booking of targets) {
      let result: Booking | null;
      try {
        result = await ScheduleService.updateBookingStatus(booking.id, 'completed', {
          consumeOnNoShow: true,
        });
      } catch {
        blocked += 1;
        continue;
      }
      if (!result) {
        blocked += 1;
        continue;
      }
      if (!booking.sessionPassId && !result.sessionPassId) missingPass += 1;
      const notice = bookingChangeNotice(booking, 'completed', bookingUi.sessionNoun || '수업');
      if (notice) notifyCustomer(booking, notice.title, notice.message);
    }
    if (blocked > 0 && blocked === targets.length) {
      showToast('이용권 잔여가 없어 참석 완료 처리할 수 없습니다.', 'error');
      return;
    }
    showToast(
      blocked > 0
        ? `참석 완료 ${targets.length - blocked}명, 이용권 부족으로 제외 ${blocked}명`
        : missingPass > 0
          ? `참석 완료로 닫았습니다. 이용권 잔여 없음 ${missingPass}명`
          : '참석 완료로 닫았습니다.',
      blocked > 0 || missingPass > 0 ? 'info' : 'success'
    );
  };

  const setGroupCapacity = (
    group: { serviceId: string; staffId: string; startsAt: string; staffName: string },
    next: number
  ) => {
    const service =
      services.find((item) => item.id === group.serviceId) ??
      ScheduleService.getServiceOfferings().find((item) => item.id === group.serviceId);
    if (!service || !saveSlotCapacity(service.id, group.staffId, group.startsAt, next)) return;
    showToast('이 시간대 정원을 저장했습니다.', 'success');
  };

  const toggleGroupClosed = (group: {
    serviceId: string;
    staffId: string;
    startsAt: string;
    staffName: string;
  }) => {
    const service =
      services.find((item) => item.id === group.serviceId) ??
      ScheduleService.getServiceOfferings().find((item) => item.id === group.serviceId);
    if (!service || !group.staffId) return;
    const closedManually = getSlotCapacityClosedManually({
      service,
      staffId: group.staffId,
      startsAt: group.startsAt,
    });
    ScheduleService.setSlotRecruitmentClosed(
      group.serviceId,
      group.staffId,
      group.startsAt,
      !closedManually
    );
    showToast(
      !closedManually
        ? `${group.staffName || staffLabel} 시간대 모집을 마감했습니다.`
        : '모집을 다시 열었습니다.',
      'success'
    );
  };

  const saveCapacityOnly = () => {
    const service = services.find((item) => item.id === formServiceId);
    if (!service || !resolvedFormStaffId) {
      showToast(`${staffLabel}와 ${serviceLabel}을 선택해 주세요.`, 'warning');
      return;
    }
    const nextCapacity = Number(formSlotCapacity);
    if (!nextCapacity) {
      showToast('정원을 입력해 주세요.', 'warning');
      return;
    }
    if (!saveSlotCapacity(service.id, resolvedFormStaffId, draftStartsAt, nextCapacity)) return;
    showToast('이 시간대 정원을 저장했습니다. 회원이 없어도 유지됩니다.', 'success');
  };

  const toggleRecruitment = (booking: Booking) => {
    if (!booking.serviceId || !booking.staffId) {
      showToast(`${staffLabel}가 지정된 예약만 모집 마감할 수 있습니다.`, 'warning');
      return;
    }
    const service =
      services.find((s) => s.id === booking.serviceId) ??
      ScheduleService.getServiceOfferings().find((s) => s.id === booking.serviceId);
    if (!service) return;
    const closedManually = getSlotCapacityClosedManually({
      service,
      staffId: booking.staffId,
      startsAt: booking.startsAt,
    });
    ScheduleService.setSlotRecruitmentClosed(
      booking.serviceId,
      booking.staffId,
      booking.startsAt,
      !closedManually
    );
    showToast(
      !closedManually
        ? `${booking.staffName || staffLabel} 시간대 모집을 마감했습니다.`
        : '모집을 다시 열었습니다.',
      'success'
    );
  };

  return {
    handleLegacyReschedule,
    promoteWaitlist,
    updateStatus,
    completeClass,
    setGroupCapacity,
    toggleGroupClosed,
    saveCapacityOnly,
    toggleRecruitment,
  };
}
