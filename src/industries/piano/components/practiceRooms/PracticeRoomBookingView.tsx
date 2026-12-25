import { useMemo, useState, type FC } from 'react';
import { Wrench } from 'lucide-react';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { useApp } from '@/context/AppContext';
import { settingsStorage } from '@/services/storage/settingsStorage';
import { rosterStorage } from '@/capabilities/roster/infrastructure/rosterStorage';
import { attendanceStorage } from '@/capabilities/attendance/infrastructure/attendanceStorage';
import {
  findPracticeRoomSlotConflicts,
  formatConflictSummary,
} from '@/capabilities/scheduling';
import { notifyParentPracticeRoomBooked } from '@/capabilities/booking';
import type { PracticeRoomBooking } from '@/capabilities/resources/types';
import { RoomBookingView } from '@/capabilities/seat_room';
import {
  seoulDateFromIso,
  seoulTimeFromIso,
  type PracticeRoomRow,
  type RoomReservationRow,
} from '@/core/customer/services/practiceRoomReservationService';
import { PianoRoomTuningModal } from './PianoRoomTuningModal';
import {
  getRoomTuningRecord,
  calculateTuningDDay,
  type RoomTuningRecord,
} from './pianoTuningHelpers';

const PIANO_PRESET_MEMOS = [
  '바이엘/체르니',
  '작품곡 연습',
  '콩쿠르 대비',
  '자유 연습',
  '레슨 전 대기',
] as const;

function toConflictBookings(rows: RoomReservationRow[]): PracticeRoomBooking[] {
  return rows.map((row) => ({
    id: row.id,
    studentId: row.customer_id,
    studentName: row.customers?.name || '',
    room: row.practice_rooms?.name || '',
    date: seoulDateFromIso(row.starts_at),
    startTime: seoulTimeFromIso(row.starts_at),
    endTime: seoulTimeFromIso(row.ends_at),
    createdBy: row.requested_by,
    status: row.status,
    memo: row.memo || undefined,
    createdAt: row.created_at,
  }));
}

/**
 * 피아노 연습실 예약/현황 뷰
 * - 공통 RoomBookingView(seat_room Capability)에 피아노 조율 점검 배지·모달 및 충돌·알림 어댑터 주입
 */
export const PracticeRoomBookingView: FC = () => {
  const { showToast, openConfirmDialog } = useApp();
  const [tuningModalRecord, setTuningModalRecord] = useState<RoomTuningRecord | null>(null);

  const deps = useMemo(
    () => ({
      showToast,
      openConfirmDialog,
      getSettings: () => settingsStorage.getSettings(),
      getClasses: () => rosterStorage.getClasses(),
      checkSlotConflicts: ({
        date,
        startTime,
        endTime,
        roomName,
        bookings,
      }: {
        date: string;
        startTime: string;
        endTime: string;
        roomName: string;
        bookings: RoomReservationRow[];
      }) => {
        const conflicts = findPracticeRoomSlotConflicts({
          classes: rosterStorage.getClasses(),
          makeups: attendanceStorage.getMakeupItems(),
          bookings: toConflictBookings(bookings),
          candidate: { date, startTime, endTime, room: roomName },
        });
        return conflicts.length > 0 ? formatConflictSummary(conflicts) : null;
      },
      notifyBooked: notifyParentPracticeRoomBooked,
    }),
    [showToast, openConfirmDialog]
  );

  const renderRoomMeta = (room: PracticeRoomRow) => {
    const tuningRecord = getRoomTuningRecord(room.id, room.name);
    const tuning = calculateTuningDDay(tuningRecord.lastTunedAt, tuningRecord.tuningCycleMonths);
    const hasIssue = Boolean(tuningRecord.issueNotes?.trim());
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setTuningModalRecord(tuningRecord);
        }}
        title="피아노 조율 및 건반 상태 점검"
        className={`px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1 ${
          hasIssue
            ? 'bg-rose-50 border-rose-300 text-rose-700 font-bold animate-pulse'
            : tuning.status === 'overdue'
            ? 'bg-amber-50 border-amber-300 text-amber-700 font-medium'
            : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100'
        }`}
      >
        <Wrench className="w-2.5 h-2.5 text-slate-400" strokeWidth={1.5} />
        <span>
          {hasIssue
            ? '⚠️ 점검 필요'
            : !tuningRecord.lastTunedAt
              ? '조율 미등록'
              : `조율 D-${Math.max(0, tuning.daysRemaining)}`}
        </span>
      </button>
    );
  };

  return (
    <div className={DESKTOP_CONTAINERS.wide}>
      <RoomBookingView
        deps={deps}
        presetMemos={PIANO_PRESET_MEMOS}
        defaultMemo="자유 연습"
        renderRoomMeta={renderRoomMeta}
        extraModals={
          tuningModalRecord ? (
            <PianoRoomTuningModal
              isOpen={Boolean(tuningModalRecord)}
              onClose={() => setTuningModalRecord(null)}
              record={tuningModalRecord}
              onSaved={() => {
                setTuningModalRecord(null);
              }}
            />
          ) : null
        }
      />
    </div>
  );
};
