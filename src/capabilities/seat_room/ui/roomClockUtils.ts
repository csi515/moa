/** 기본 공간 이용 시간 (분) */
export const DEFAULT_ROOM_SLOT_MINUTES = 50;

export function resolveRoomSlotMinutes(raw?: number | null): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_ROOM_SLOT_MINUTES;
  return Math.min(240, Math.max(10, Math.round(n)));
}

export function addMinutesToClock(clock: string, minutes: number): string {
  const [hStr, mStr] = (clock || '00:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return clock;
  const total = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + minutes));
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}
