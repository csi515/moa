import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { BOOKING_STATUS_LABEL } from '@/core/schedules/bookingStatusLabel';
import { confirmBookingDeposit } from '@/core/schedules/confirmBookingDeposit';
import type { Booking, BookingStatus } from '@/core/types/schedule';
import { showToast } from '@/shared/feedback/uiFeedback';
import { Button, Modal } from '@/shared/components';

export interface BookingDetailModalProps {
  booking: Booking | null;
  staffLabel: string;
  appointment: boolean;
  statusConfirmBtnClass: string;
  onClose: () => void;
  onPromoteWaitlist: (booking: Booking) => void;
  onUpdateStatus: (booking: Booking, status: BookingStatus) => void;
}

export const BookingDetailModal: React.FC<BookingDetailModalProps> = ({
  booking,
  staffLabel,
  appointment,
  statusConfirmBtnClass,
  onClose,
  onPromoteWaitlist,
  onUpdateStatus,
}) => (
  <Modal
    isOpen={Boolean(booking)}
    onClose={onClose}
    title={booking?.isMasked ? '동료 비공개(바쁨) 일정' : '예약 상세 정보'}
  >
    {booking && (
      <div className="p-6 space-y-4">
        {booking.isMasked ? (
          <div className="space-y-3">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-start gap-3">
              <div className="p-2 bg-slate-200/80 rounded-xl text-slate-600">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-800">동료 직원의 비공개(바쁨) 일정</h4>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  해당 직원이 상세 정보를 비공개로 설정하였습니다. 슬롯 예약 상태(바쁨)만 공유되며, 고객명·연락처·시술 메모 등 민감 정보는 자동 보호됩니다.
                </p>
              </div>
            </div>

            <div>
              <p className="text-base font-bold text-slate-900">
                {booking.staffName || '동료 직원'} 일정
              </p>
              <p className="text-xs font-mono font-bold text-slate-600 mt-1">
                {booking.startsAt.slice(0, 16).replace('T', ' ')} ~ {booking.endsAt.slice(11, 16)}
              </p>
              {booking.roomName && (
                <p className="text-xs text-slate-500 mt-1">배정 공간: {booking.roomName}</p>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="button" size="sm" onClick={onClose}>
                확인
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-lg font-black text-slate-900">{booking.customerName}</p>
            <p className="text-sm text-slate-600 mt-1">
              {booking.serviceName} · {booking.staffName || `${staffLabel} 미지정`}
              {booking.roomName ? ` · ${booking.roomName}` : ''}
            </p>
            <p className="text-xs font-mono font-bold text-teal-700 mt-1">
              {booking.startsAt.slice(0, 16).replace('T', ' ')} ~ {booking.endsAt.slice(11, 16)}
            </p>
            {booking.memo && (
              <p className="text-xs text-slate-500 mt-2 p-3 bg-slate-50 rounded-xl whitespace-pre-wrap">
                {booking.memo}
              </p>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap">
          <span className="text-xs font-bold px-2 py-1 rounded-lg bg-slate-100 text-slate-700">
            {BOOKING_STATUS_LABEL[booking.status]}
          </span>

          {appointment && booking.depositStatus && booking.depositStatus !== 'confirmed' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const { createdIncome, income } = confirmBookingDeposit(booking);
                showToast(
                  createdIncome && income
                    ? `예약금 입금 확인 · 수입 ${income.amount.toLocaleString('ko-KR')}원 반영`
                    : '예약금 입금을 확인했습니다.',
                  'success'
                );
                onClose();
              }}
              className="bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
            >
              입금 확인
            </Button>
          )}

          {appointment && booking.waitlist && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                onPromoteWaitlist(booking);
                onClose();
              }}
            >
              일반 신청으로
            </Button>
          )}

          {booking.status === 'scheduled' && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onUpdateStatus(booking, 'confirmed');
                onClose();
              }}
              className={statusConfirmBtnClass}
            >
              확정
            </Button>
          )}

          {(booking.status === 'scheduled' || booking.status === 'confirmed') && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onUpdateStatus(booking, 'completed');
                  onClose();
                }}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                완료
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  onUpdateStatus(booking, 'cancelled');
                  onClose();
                }}
              >
                취소
              </Button>
            </>
          )}
        </div>
      </div>
    )}
  </Modal>
);
