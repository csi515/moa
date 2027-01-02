import { useMemo, useState } from 'react';
import { useScheduleService } from '@/core/services/useScheduleService';
import { useApp } from '@/context/AppContext';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { EmptyState } from '@/shared/components';
import { Button, FormField, FORM_CONTROL_CLASS, StatusBadge } from '@/shared/components/ui';
import { useAsyncLock } from '@/shared/hooks';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import { formatLocalDateTimeDisplay } from '@/shared/utils/localDate';
import type { Booking } from '@/core/types/schedule';
import { BOOKING_STATUS_LABEL } from '@/core/schedules/bookingStatusLabel';

/** 피부관리 고객 상세 — 예약 연계 시술 기록 */
export function SkinChartTab({ customerId }: { customerId: string }) {
  const { showToast } = useApp();
  const refreshKey = useStorageRefresh();
  const scheduleService = useScheduleService();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [initialSkinCondition, setInitialSkinCondition] = useState('');
  const [initialChartNote, setInitialChartNote] = useState('');
  const [skinCondition, setSkinCondition] = useState('');
  const [chartNote, setChartNote] = useState('');
  const { withLock, isLocked: saving } = useAsyncLock();

  const bookings = useMemo(
    () =>
      scheduleService
        .getBookings()
        .filter((b) => b.customerId === customerId && b.status !== 'cancelled')
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
    [customerId, refreshKey]
  );

  const isDirty =
    editingId !== null &&
    (skinCondition !== initialSkinCondition || chartNote !== initialChartNote);

  const { confirmDiscard } = useDirtyFormGuard({
    isDirty,
    confirmTitle: '시술 기록 수정 취소',
    confirmMessage: '저장하지 않은 변경사항이 있습니다. 수정을 취소하시겠습니까?',
  });

  const startEdit = async (booking: Booking) => {
    if (editingId && editingId !== booking.id && !(await confirmDiscard())) {
      return;
    }
    const sc = booking.skinCondition || '';
    const note = booking.chartNote || '';
    setEditingId(booking.id);
    setInitialSkinCondition(sc);
    setInitialChartNote(note);
    setSkinCondition(sc);
    setChartNote(note);
  };

  const cancelEdit = async () => {
    if (await confirmDiscard()) {
      setEditingId(null);
    }
  };

  const saveChart = async (booking: Booking) => {
    await withLock(async () => {
      try {
        scheduleService.saveBooking({
          ...booking,
          skinCondition: skinCondition.trim() || undefined,
          chartNote: chartNote.trim() || undefined,
        });
        setEditingId(null);
        showToast('시술 기록이 저장되었습니다.', 'success');
      } catch (err) {
        showToast.error(err, '시술 기록 저장에 실패했습니다.');
      }
    });
  };

  if (bookings.length === 0) {
    return (
      <EmptyState
        title="시술 기록이 없습니다"
        description="예약을 등록하면 이곳에 피부 상태와 시술 메모를 남길 수 있습니다."
      />
    );
  }

  return (
    <div className="space-y-3">
      {bookings.map((booking) => {
        const editing = editingId === booking.id;
        return (
          <div
            key={booking.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">{booking.serviceName || '시술'}</p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {formatLocalDateTimeDisplay(booking.startsAt)}
                  {booking.staffName ? ` · ${booking.staffName}` : ''}
                  {booking.roomName ? ` · ${booking.roomName}` : ''}
                </p>
              </div>
              <StatusBadge
                status={
                  booking.status === 'completed'
                    ? 'success'
                    : booking.status === 'no_show'
                      ? 'danger'
                      : 'neutral'
                }
                size="sm"
              >
                {BOOKING_STATUS_LABEL[booking.status]}
              </StatusBadge>
            </div>

            {editing ? (
              <div className="space-y-3 pt-1">
                <FormField label="피부 상태">
                  <input
                    value={skinCondition}
                    onChange={(e) => setSkinCondition(e.target.value)}
                    placeholder="예: 수분 부족, 홍조 완화, 트러블 진정"
                    className={`${FORM_CONTROL_CLASS} min-h-[44px]`}
                  />
                </FormField>
                <FormField label="시술 메모">
                  <textarea
                    value={chartNote}
                    onChange={(e) => setChartNote(e.target.value)}
                    rows={3}
                    placeholder="사용 앰플, 기기 강도, 주의사항 및 다음 권장 케어를 기록하세요."
                    className={`${FORM_CONTROL_CLASS} min-h-[88px]`}
                  />
                </FormField>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="default"
                    isLoading={saving}
                    disabled={saving}
                    onClick={() => void saveChart(booking)}
                  >
                    저장
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    disabled={saving}
                    onClick={() => void cancelEdit()}
                  >
                    취소
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs text-slate-700">
                  <span className="font-bold">피부 상태 </span>
                  {booking.skinCondition || '미기록'}
                </p>
                <p className="text-xs text-slate-600 whitespace-pre-line">
                  {booking.chartNote || '시술 메모가 없습니다.'}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void startEdit(booking)}
                  className="text-rose-600 hover:bg-rose-50 px-2"
                >
                  기록 수정
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
