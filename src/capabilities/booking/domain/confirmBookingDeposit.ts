import type { Booking } from '@/core/types/schedule';
import { ScheduleService } from '@/core/services/scheduleService';
import { settingsStorage } from '@/services/storage/settingsStorage';
import {
  getBookingDepositIncomePort,
  type BookingDepositIncomeRecord,
} from '@/shared/billing/bookingIncomePort';
import { formatBusinessYmd, todayIsoLocal } from '@/shared/utils/localDate';

/** 예약금 입금 확인 → 예약 상태 + 재무 수입 포트 연결 (중복 방지) */
export function confirmBookingDeposit(booking: Booking): {
  booking: Booking;
  income: BookingDepositIncomeRecord | null;
  createdIncome: boolean;
} {
  const settings = settingsStorage.getSettings();
  const amount = Math.max(0, Number(settings.depositAmount || 0));

  const updated = ScheduleService.saveBooking({
    ...booking,
    depositStatus: 'confirmed',
  });

  if (amount <= 0) {
    return { booking: updated, income: null, createdIncome: false };
  }

  const port = getBookingDepositIncomePort();
  if (!port) {
    return { booking: updated, income: null, createdIncome: false };
  }

  const existed = Boolean(port.findExisting('booking', booking.id));
  const income = port.upsert({
    sourceType: 'booking',
    paymentId: booking.id,
    date: booking.startsAt ? formatBusinessYmd(booking.startsAt) : todayIsoLocal(),
    amount,
    paymentMethod: 'transfer',
    description: `예약금 · ${booking.customerName}${
      booking.serviceName ? ` · ${booking.serviceName}` : ''
    }`,
    payer: booking.customerName,
    memo: `booking:${booking.id}`,
  });

  return { booking: updated, income, createdIncome: !existed };
}
