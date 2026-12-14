import React from 'react';
import { ScheduleService } from '@/core/services/scheduleService';
import { BOOKING_STATUS_LABEL } from '@/core/schedules/bookingStatusLabel';
import { confirmBookingDeposit } from '@/core/schedules/confirmBookingDeposit';
import type { Booking, BookingStatus, ServiceOffering, SlotRecruitment } from '@/core/types/schedule';
import { showToast } from '@/shared/feedback/uiFeedback';
import { Button, EmptyState, Input } from '@/shared/components';
import { CapacitySlotList } from './CapacitySlotList';

export interface SlotCapacitySummary {
  occupied: number;
  maxCapacity: number;
  remaining: number;
  isClosed: boolean;
  closedManually: boolean;
}

export interface BookingListViewProps {
  classSlots: boolean;
  appointment: boolean;
  filtered: Booking[];
  allBookingsRaw: Booking[];
  services: ServiceOffering[];
  recruitments: SlotRecruitment[];
  presetRecruitments: React.ComponentProps<typeof CapacitySlotList>['presetRecruitments'];
  getSlotCapacity: (params: {
    service: ServiceOffering;
    staffId: string;
    startsAt: string;
  }) => SlotCapacitySummary;
  instructors: Array<{ id: string; name: string }>;
  treatmentRooms: Array<{ id: string; name: string }>;
  isScoped: boolean;
  staffId: string | null;
  staffLabel: string;
  accentText: string;
  statusConfirmBtnClass: string;
  onSetGroupCapacity: (
    group: { staffId: string; serviceId: string; startsAt: string; capacity?: number },
    nextCapacity: number
  ) => void;
  onToggleGroupClosed: (group: {
    staffId: string;
    serviceId: string;
    startsAt: string;
    capacity?: number;
  }) => void;
  onUpdateStatus: (booking: Booking, status: BookingStatus) => void;
  onCompleteClass: (group: { bookings: Booking[] }) => void;
  onPromoteWaitlist: (booking: Booking) => void;
  onLegacyReschedule: (booking: Booking, time: string) => void;
  onToggleRecruitment: (booking: Booking) => void;
  onAssignCustomerRequest: (
    booking: Booking,
    patch: { staffId?: string; roomId?: string }
  ) => void;
  onOpenChart: (booking: Booking) => void;
}

export const BookingListView: React.FC<BookingListViewProps> = ({
  classSlots,
  appointment,
  filtered,
  allBookingsRaw,
  services,
  recruitments,
  presetRecruitments,
  getSlotCapacity,
  instructors,
  treatmentRooms,
  isScoped,
  staffId,
  staffLabel,
  accentText,
  statusConfirmBtnClass,
  onSetGroupCapacity,
  onToggleGroupClosed,
  onUpdateStatus,
  onCompleteClass,
  onPromoteWaitlist,
  onLegacyReschedule,
  onToggleRecruitment,
  onAssignCustomerRequest,
  onOpenChart,
}) => {
  if (classSlots) {
    if (filtered.length === 0 && presetRecruitments.length === 0) {
      return <EmptyState icon={<span className="text-3xl">📭</span>} title="예약 내역이 없습니다" />;
    }
    return (
      <CapacitySlotList
        bookings={filtered}
        allBookings={allBookingsRaw}
        services={ScheduleService.getServiceOfferings()}
        recruitments={recruitments}
        presetRecruitments={presetRecruitments}
        staffNameById={Object.fromEntries(instructors.map((item) => [item.id, item.name]))}
        canEditSlot={(id) => !isScoped || id === staffId}
        onSetCapacity={onSetGroupCapacity}
        onToggleClosed={onToggleGroupClosed}
        onUpdateStatus={onUpdateStatus}
        onCompleteClass={onCompleteClass}
      />
    );
  }

  if (filtered.length === 0) {
    return <EmptyState icon={<span className="text-3xl">📭</span>} title="예약 내역이 없습니다" />;
  }

  if (appointment) {
    return (
      <div className="space-y-3 max-w-7xl mx-auto">
        {filtered.map((b) => {
          const service =
            services.find((s) => s.id === b.serviceId) ??
            ScheduleService.getServiceOfferings().find((s) => s.id === b.serviceId);
          const capacity =
            service && b.serviceId && b.staffId
              ? getSlotCapacity({
                  service,
                  staffId: b.staffId,
                  startsAt: b.startsAt,
                })
              : null;

          return (
            <div key={b.id} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900">{b.customerName}</p>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {b.serviceName} · {b.staffName || `${staffLabel} 미지정`}
                    {b.roomName ? ` · ${b.roomName}` : ''}
                  </p>
                  <p className={`text-xs font-semibold mt-1 ${accentText}`}>
                    {b.startsAt.slice(0, 16).replace('T', ' ')} ~ {b.endsAt.slice(11, 16)}
                  </p>
                  {b.memo && (
                    <p className="text-[11px] text-slate-500 mt-1 whitespace-pre-wrap">{b.memo}</p>
                  )}
                  {capacity && (
                    <p
                      className={`text-[11px] font-bold mt-1 ${
                        capacity.isClosed ? 'text-rose-600' : 'text-slate-500'
                      }`}
                    >
                      {b.staffName ? `${b.staffName} · ` : ''}
                      정원 {capacity.occupied}/{capacity.maxCapacity}
                      {capacity.isClosed
                        ? capacity.closedManually
                          ? ' · 모집 마감'
                          : ' · 정원 마감'
                        : ` · 잔여 ${capacity.remaining}자리`}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs font-bold px-2 py-1 rounded-lg bg-slate-100 text-slate-700">
                    {b.waitlist
                      ? '대기'
                      : b.requestedBy === 'customer' && b.status === 'scheduled'
                        ? '신청'
                        : BOOKING_STATUS_LABEL[b.status]}
                  </span>
                  {b.status === 'no_show' && b.depositStatus === 'confirmed' && (
                    <span className="text-xs font-bold px-2 py-1 rounded-lg bg-amber-50 text-amber-800">
                      예약금 미반환
                    </span>
                  )}
                  {b.depositStatus && b.depositStatus !== 'confirmed' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const { createdIncome, income } = confirmBookingDeposit(b);
                        showToast(
                          createdIncome && income
                            ? `예약금 입금 확인 · 수입 ${income.amount.toLocaleString('ko-KR')}원 반영`
                            : '예약금 입금을 확인했습니다.',
                          'success'
                        );
                      }}
                      className="bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                    >
                      입금 확인
                    </Button>
                  )}
                  {b.waitlist && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onPromoteWaitlist(b)}
                    >
                      일반 신청으로
                    </Button>
                  )}
                  {(b.status === 'scheduled' || b.status === 'confirmed') && (
                    <Input
                      type="time"
                      inputSize="sm"
                      defaultValue={b.startsAt.slice(11, 16)}
                      aria-label="예약 시간 변경"
                      onBlur={(e) => {
                        if (e.target.value && e.target.value !== b.startsAt.slice(11, 16)) {
                          onLegacyReschedule(b, e.target.value);
                        }
                      }}
                      className="w-auto min-h-[44px]"
                    />
                  )}
                  {b.serviceId && b.staffId && capacity && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onToggleRecruitment(b)}
                    >
                      {capacity.closedManually ? '모집 재개' : '모집 마감'}
                    </Button>
                  )}
                  {b.requestedBy === 'customer' && b.status === 'scheduled' && (
                    <div className="flex flex-wrap gap-2 w-full">
                      <select
                        value={b.staffId || ''}
                        onChange={(e) => onAssignCustomerRequest(b, { staffId: e.target.value })}
                        className="px-2 py-1 text-xs border border-slate-200 rounded-lg min-h-[44px] flex-1 min-w-[8rem]"
                        aria-label="희망 관리사"
                      >
                        <option value="">관리사 미지정</option>
                        {(isScoped && staffId
                          ? instructors.filter((t) => t.id === staffId)
                          : instructors
                        ).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={b.roomId || ''}
                        onChange={(e) => onAssignCustomerRequest(b, { roomId: e.target.value })}
                        className="px-2 py-1 text-xs border border-slate-200 rounded-lg min-h-[44px] flex-1 min-w-[8rem]"
                        aria-label="관리실"
                      >
                        <option value="">관리실 미지정</option>
                        {treatmentRooms.map((room) => (
                          <option key={room.id} value={room.id}>
                            {room.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenChart(b)}
                    className="bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                  >
                    기록
                  </Button>
                  {b.status === 'scheduled' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onUpdateStatus(b, 'confirmed')}
                      className={statusConfirmBtnClass}
                    >
                      확정
                    </Button>
                  )}
                  {(b.status === 'scheduled' || b.status === 'confirmed') && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onUpdateStatus(b, 'completed')}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        완료
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => onUpdateStatus(b, 'cancelled')}
                      >
                        취소
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-3 max-w-7xl mx-auto">
      {filtered.map((b) => (
        <div key={b.id} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-bold text-slate-900">{b.customerName}</p>
              <p className="text-sm text-slate-600 mt-0.5">
                {b.serviceName} · {b.staffName || `${staffLabel} 미지정`}
              </p>
              <p className={`text-xs font-semibold mt-1 ${accentText}`}>
                {b.startsAt.slice(0, 16).replace('T', ' ')} ~ {b.endsAt.slice(11, 16)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="text-xs font-bold px-2 py-1 rounded-lg bg-slate-100 text-slate-700">
                {BOOKING_STATUS_LABEL[b.status]}
              </span>
              {b.status === 'scheduled' && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onUpdateStatus(b, 'confirmed')}
                  className={statusConfirmBtnClass}
                >
                  확정
                </Button>
              )}
              {(b.status === 'scheduled' || b.status === 'confirmed') && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onUpdateStatus(b, 'completed')}
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    완료
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => onUpdateStatus(b, 'cancelled')}
                  >
                    취소
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
