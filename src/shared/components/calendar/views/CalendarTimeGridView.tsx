import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FC,
  type ReactNode,
} from 'react';
import type { DayOfWeek } from '@/core/staff/workWindow';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import {
  CalendarTimeGridAllDayModal,
  CalendarTimeGridAllDayRow,
} from './CalendarTimeGridAllDay';
import { CalendarTimeGridEventBlock } from './CalendarTimeGridEventBlock';
import type {
  CalendarEngineMode,
  CalendarEventItem,
  CalendarRangeTarget,
  CalendarResourceColumn,
  CalendarSlotTarget,
} from '../types';
import {
  DAYS_OF_WEEK,
  JS_DAY_TO_DAY_OF_WEEK,
  formatDateIso,
  getConsecutiveDaysForDate,
  getWeekDaysForDate,
  toHhmm,
  toMinutes,
} from '../utils/calendarMath';
import { resolveEventColors } from '../utils/eventColors';
import {
  computeMovedEventRange,
  computeNowIndicatorTopPercent,
  layoutOverlappingEvents,
  snapOffsetYToMinutes,
  type PositionedCalendarEvent,
  type TimeGridConfig,
} from '../utils/timeGridLayout';

export interface CalendarTimeGridViewProps<T = any> {
  viewType: 'day' | '3day' | 'week';
  mode: CalendarEngineMode;
  currentDate: Date;
  events: CalendarEventItem<T>[];
  resources?: CalendarResourceColumn[];
  weekStartsOn?: 0 | 1;
  startHour?: number;
  endHour?: number;
  slotInterval?: number;
  readOnly?: boolean;
  isDesktopLayout?: boolean;
  onEventMove?: (
    event: CalendarEventItem<T>,
    target: CalendarSlotTarget
  ) => Promise<boolean | void>;
  onEventResize?: (
    event: CalendarEventItem<T>,
    target: { endTime: string }
  ) => Promise<boolean | void>;
  onExternalDrop?: (
    e: React.DragEvent,
    target: CalendarSlotTarget
  ) => Promise<boolean | void> | void;
  onSlotClick?: (slot: CalendarSlotTarget) => void;
  onEventClick?: (event: CalendarEventItem<T>) => void;
  onRangeSelect?: (range: CalendarRangeTarget) => void;
  renderEventCard?: (
    event: CalendarEventItem<T>,
    view: 'day' | '3day' | 'week'
  ) => ReactNode;
  confirmBeforeMove?: (
    event: CalendarEventItem<T>,
    target: CalendarSlotTarget
  ) => Promise<boolean>;
}

interface GridColumn {
  key: string;
  label: string;
  subLabel?: string;
  isToday?: boolean;
  isSunday?: boolean;
  isSaturday?: boolean;
  date?: string;
  dayOfWeek?: DayOfWeek;
  roomId?: string;
  staffId?: string;
}

const DND_EVENT_MIME = 'application/x-moa-calendar-event';
const HOUR_HEIGHT_PX = 60;

export const CalendarTimeGridView: FC<CalendarTimeGridViewProps> = ({
  viewType,
  mode,
  currentDate,
  events,
  resources = [],
  weekStartsOn = 0,
  startHour = 8,
  endHour = 22,
  slotInterval = 30,
  readOnly = false,
  isDesktopLayout = true,
  onEventMove,
  onEventResize,
  onExternalDrop,
  onSlotClick,
  onEventClick,
  onRangeSelect,
  renderEventCard,
  confirmBeforeMove,
}) => {
  const isTimetable = mode === 'recurring_timetable';
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [allDayOverflowCol, setAllDayOverflowCol] = useState<{
    title: string;
    events: CalendarEventItem[];
  } | null>(null);
  const currentDateStr = formatDateIso(currentDate);
  const currentDow = JS_DAY_TO_DAY_OF_WEEK[currentDate.getDay()];

  const gridConfig: TimeGridConfig = useMemo(
    () => ({
      startHour,
      endHour,
      slotInterval,
      hourHeightPx: HOUR_HEIGHT_PX,
      minEventHeightPx: 24,
    }),
    [startHour, endHour, slotInterval]
  );

  const totalHours = Math.max(1, endHour - startHour);
  const gridHeightPx = totalHours * HOUR_HEIGHT_PX;

  const hourMarks = useMemo(() => {
    const list: number[] = [];
    for (let h = startHour; h < endHour; h++) list.push(h);
    return list;
  }, [startHour, endHour]);

  // 1분 주기 현재 시각(Now Indicator)
  const [nowMinutes, setNowMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const nowTopPercent = computeNowIndicatorTopPercent(nowMinutes, startHour, endHour);

  // 초기 진입 시 첫 일정 또는 현재 시각 부근으로 자동 스크롤 (이른 수업이 상단 바깥에 가리지 않도록)
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const earliestEventMinutes = events.reduce((min, ev) => {
      const m = toMinutes(ev.startTime);
      return Number.isFinite(m) && m < min ? m : min;
    }, Infinity);
    const desiredStartMinutes =
      Number.isFinite(earliestEventMinutes)
        ? Math.min(earliestEventMinutes - 30, nowMinutes - 90)
        : nowMinutes - 90;
    if (nowTopPercent !== null || Number.isFinite(earliestEventMinutes)) {
      const targetPx = Math.max(0, ((desiredStartMinutes - startHour * 60) / 60) * HOUR_HEIGHT_PX);
      el.scrollTop = targetPx;
    } else {
      el.scrollTop = 0;
    }
    // 뷰 타입이 바뀔 때만 스크롤 위치 초기화
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewType]);

  // 컬럼 계산 (일간+자원 | 일간 | 3일 | 주간)
  const columns: GridColumn[] = useMemo(() => {
    if (viewType === 'day' && resources.length > 0) {
      return resources.map((r) => ({
        key: r.id,
        label: r.name,
        subLabel: r.category === 'room' ? '공간' : '담당',
        date: isTimetable ? undefined : currentDateStr,
        dayOfWeek: currentDow,
        roomId: r.category === 'room' ? r.id : undefined,
        staffId: r.category === 'staff' ? r.id : undefined,
      }));
    }

    if (viewType === 'day') {
      return [
        {
          key: isTimetable ? currentDow : currentDateStr,
          label: String(currentDate.getDate()),
          subLabel: currentDow,
          isToday: formatDateIso(new Date()) === currentDateStr,
          isSunday: currentDate.getDay() === 0,
          isSaturday: currentDate.getDay() === 6,
          date: isTimetable ? undefined : currentDateStr,
          dayOfWeek: currentDow,
        },
      ];
    }

    if (viewType === '3day') {
      const days = getConsecutiveDaysForDate(currentDate, 3);
      return days.map((d) => ({
        key: isTimetable ? d.dayOfWeek : d.date,
        label: String(d.dayNumber),
        subLabel: d.dayOfWeek,
        isToday: d.isToday,
        isSunday: d.dayOfWeek === '일',
        isSaturday: d.dayOfWeek === '토',
        date: isTimetable ? undefined : d.date,
        dayOfWeek: d.dayOfWeek,
      }));
    }

    // week
    if (isTimetable) {
      return DAYS_OF_WEEK.map((dow) => ({
        key: dow,
        label: `${dow}요일`,
        isSunday: dow === '일',
        isSaturday: dow === '토',
        dayOfWeek: dow,
      }));
    }

    const weekDays = getWeekDaysForDate(currentDate, weekStartsOn);
    return weekDays.map((w) => ({
      key: w.date,
      label: String(w.dayNumber),
      subLabel: w.dayOfWeek,
      isToday: w.isToday,
      isSunday: w.dayOfWeek === '일',
      isSaturday: w.dayOfWeek === '토',
      date: w.date,
      dayOfWeek: w.dayOfWeek,
    }));
  }, [viewType, resources, isTimetable, currentDate, currentDateStr, currentDow, weekStartsOn]);

  // 컬럼별 All-Day 이벤트 + 시간축 중첩 계산
  const columnBuckets = useMemo(() => {
    const map = new Map<
      string,
      { allDay: CalendarEventItem[]; timed: PositionedCalendarEvent[] }
    >();

    for (const col of columns) {
      map.set(col.key, { allDay: [], timed: [] });
    }

    const useResourceMatch = viewType === 'day' && resources.length > 0;

    const rawTimedByCol = new Map<string, CalendarEventItem[]>();
    for (const col of columns) rawTimedByCol.set(col.key, []);

    for (const ev of events) {
      let targetKey: string | undefined;

      if (useResourceMatch) {
        const dateMatched = isTimetable
          ? ev.dayOfWeek === currentDow
          : ev.date === currentDateStr;
        if (!dateMatched) continue;
        targetKey = ev.roomId || ev.staffId || columns[0]?.key;
      } else {
        targetKey = isTimetable ? ev.dayOfWeek : ev.date;
      }

      if (!targetKey || !map.has(targetKey)) continue;
      if (ev.isAllDay) {
        map.get(targetKey)!.allDay.push(ev);
      } else {
        rawTimedByCol.get(targetKey)!.push(ev);
      }
    }

    for (const col of columns) {
      const bucket = map.get(col.key)!;
      bucket.timed = layoutOverlappingEvents(rawTimedByCol.get(col.key) || [], gridConfig);
    }

    return map;
  }, [columns, events, viewType, resources.length, isTimetable, currentDow, currentDateStr, gridConfig]);

  const hasAnyAllDay = useMemo(() => {
    for (const bucket of columnBuckets.values()) {
      if (bucket.allDay.length > 0) return true;
    }
    return false;
  }, [columnBuckets]);

  // 드래그 이동 고스트 상태
  const [dragGhost, setDragGhost] = useState<{
    colKey: string;
    startTime: string;
    endTime: string;
    title: string;
  } | null>(null);
  const draggingEventRef = useRef<CalendarEventItem | null>(null);

  // 리사이즈 라이브 프리뷰 상태
  const [resizePreview, setResizePreview] = useState<{
    eventId: string;
    endTime: string;
    heightPx: number;
  } | null>(null);

  // 빈 슬롯 범위 드래그 선택 상태
  const [rangeDrag, setRangeDrag] = useState<{
    col: GridColumn;
    startMin: number;
    endMin: number;
  } | null>(null);

  const handleDragStart = (e: DragEvent, ev: CalendarEventItem) => {
    if (readOnly || !isDesktopLayout || ev.isDraggable === false) {
      e.preventDefault();
      return;
    }
    draggingEventRef.current = ev;
    e.dataTransfer.setData(DND_EVENT_MIME, JSON.stringify(ev));
    e.dataTransfer.setData('text/plain', ev.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleTrackDragOver = (e: DragEvent<HTMLDivElement>, col: GridColumn) => {
    if (readOnly || !isDesktopLayout) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const rect = e.currentTarget.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const snappedMin = snapOffsetYToMinutes(offsetY, rect.height, gridConfig, 'floor');

    const activeEv = draggingEventRef.current;
    if (activeEv) {
      const range = computeMovedEventRange(
        activeEv.startTime,
        activeEv.endTime,
        snappedMin,
        gridConfig
      );
      setDragGhost({
        colKey: col.key,
        startTime: range.startTime,
        endTime: range.endTime,
        title: activeEv.title,
      });
    } else {
      setDragGhost({
        colKey: col.key,
        startTime: toHhmm(snappedMin),
        endTime: toHhmm(Math.min(endHour * 60, snappedMin + slotInterval)),
        title: '여기에 놓기',
      });
    }
  };

  const handleTrackDragLeave = () => {
    setDragGhost(null);
  };

  const handleTrackDrop = async (e: DragEvent<HTMLDivElement>, col: GridColumn) => {
    setDragGhost(null);
    draggingEventRef.current = null;
    if (readOnly || !isDesktopLayout) return;
    e.preventDefault();

    const rect = e.currentTarget.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const snappedMin = snapOffsetYToMinutes(offsetY, rect.height, gridConfig, 'floor');
    const startTime = toHhmm(snappedMin);

    const rawData = e.dataTransfer.getData(DND_EVENT_MIME);
    if (!rawData) {
      if (onExternalDrop) {
        await onExternalDrop(e, {
          date: col.date,
          dayOfWeek: col.dayOfWeek,
          startTime,
          roomId: col.roomId,
          staffId: col.staffId,
        });
      }
      return;
    }

    try {
      const event: CalendarEventItem = JSON.parse(rawData);
      const target: CalendarSlotTarget = {
        date: col.date,
        dayOfWeek: col.dayOfWeek,
        startTime,
        roomId: col.roomId ?? event.roomId,
        staffId: col.staffId ?? event.staffId,
      };

      const isSameCol = isTimetable
        ? event.dayOfWeek === target.dayOfWeek
        : event.date === target.date;
      if (
        isSameCol &&
        event.startTime === target.startTime &&
        event.roomId === target.roomId &&
        event.staffId === target.staffId
      ) {
        return;
      }

      if (confirmBeforeMove) {
        const confirmed = await confirmBeforeMove(event, target);
        if (!confirmed) return;
      }

      await onEventMove?.(event, target);
    } catch {
      // invalid JSON payload ignore
    }
  };

  const handleResizePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    posItem: PositionedCalendarEvent
  ) => {
    if (readOnly || !isDesktopLayout || posItem.event.isResizable === false) return;
    e.stopPropagation();
    e.preventDefault();

    const ev = posItem.event;
    const startY = e.clientY;
    const startMin = toMinutes(ev.startTime);
    const initialEndMin = Math.max(startMin + slotInterval, toMinutes(ev.endTime));
    let latestEndTime = ev.endTime;

    const computeNextEnd = (clientY: number) => {
      const deltaY = clientY - startY;
      const deltaMinutes = Math.round(((deltaY / HOUR_HEIGHT_PX) * 60) / slotInterval) * slotInterval;
      const nextEndMin = Math.max(
        startMin + slotInterval,
        Math.min(endHour * 60, initialEndMin + deltaMinutes)
      );
      return {
        nextEndMin,
        endTime: toHhmm(nextEndMin),
        heightPx: Math.max(24, ((nextEndMin - startMin) / 60) * HOUR_HEIGHT_PX),
      };
    };

    const onPointerMove = (moveEv: PointerEvent) => {
      const next = computeNextEnd(moveEv.clientY);
      latestEndTime = next.endTime;
      setResizePreview({
        eventId: ev.id,
        endTime: next.endTime,
        heightPx: next.heightPx,
      });
    };

    const onPointerUp = async () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      setResizePreview(null);

      if (latestEndTime !== ev.endTime) {
        await onEventResize?.(ev, { endTime: latestEndTime });
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  // 빈 슬롯 클릭 / 터치 스크롤 구분 / 데스크탑 드래그 범위 선택
  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>, col: GridColumn) => {
    if (readOnly) return;
    // 이벤트 블록 내부 클릭은 제외
    if ((e.target as HTMLElement).closest('[data-calendar-event="true"]')) return;
    // 마우스 보조/휠 버튼 클릭 무시
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const trackEl = e.currentTarget;
    const rect = trackEl.getBoundingClientRect();
    const startMin = snapOffsetYToMinutes(e.clientY - rect.top, rect.height, gridConfig, 'floor');

    // 터치/펜 또는 범위 드래그 미지원 시: pointerup 시 이동 거리 <= 8px인 순수 탭만 onSlotClick 호출
    if (e.pointerType !== 'mouse' || !onRangeSelect) {
      const startX = e.clientX;
      const startY = e.clientY;
      let moved = false;

      const cleanup = () => {
        window.removeEventListener('pointermove', onTapMove);
        window.removeEventListener('pointerup', onTapUp);
        window.removeEventListener('pointercancel', cleanup);
      };

      const onTapMove = (moveEv: PointerEvent) => {
        if (Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY) > 8) {
          moved = true;
        }
      };

      const onTapUp = () => {
        cleanup();
        if (!moved) {
          onSlotClick?.({
            date: col.date,
            dayOfWeek: col.dayOfWeek,
            startTime: toHhmm(startMin),
            roomId: col.roomId,
            staffId: col.staffId,
          });
        }
      };

      window.addEventListener('pointermove', onTapMove);
      window.addEventListener('pointerup', onTapUp);
      window.addEventListener('pointercancel', cleanup);
      return;
    }

    e.preventDefault();
    let latestStartMin = startMin;
    let latestEndMin = Math.min(endHour * 60, startMin + slotInterval);
    let renderedStartMin = latestStartMin;
    let renderedEndMin = latestEndMin;
    let dragRafId: number | null = null;
    setRangeDrag({ col, startMin: latestStartMin, endMin: latestEndMin });

    const cleanupDrag = () => {
      if (dragRafId !== null) {
        cancelAnimationFrame(dragRafId);
        dragRafId = null;
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };

    const onMove = (moveEv: PointerEvent) => {
      const curMin = snapOffsetYToMinutes(
        moveEv.clientY - rect.top,
        rect.height,
        gridConfig,
        'round'
      );
      const clampedCur = Math.max(startHour * 60, Math.min(endHour * 60, curMin));
      if (clampedCur < startMin) {
        latestStartMin = clampedCur;
        latestEndMin = Math.min(endHour * 60, startMin + slotInterval);
      } else {
        latestStartMin = startMin;
        latestEndMin = Math.max(startMin + slotInterval, clampedCur);
      }
      if (latestStartMin === renderedStartMin && latestEndMin === renderedEndMin) {
        return;
      }
      if (dragRafId === null) {
        dragRafId = requestAnimationFrame(() => {
          dragRafId = null;
          renderedStartMin = latestStartMin;
          renderedEndMin = latestEndMin;
          setRangeDrag({ col, startMin: latestStartMin, endMin: latestEndMin });
        });
      }
    };

    const onCancel = () => {
      cleanupDrag();
      setRangeDrag(null);
    };

    const onUp = () => {
      cleanupDrag();
      setRangeDrag(null);

      if (latestEndMin - latestStartMin > slotInterval) {
        onRangeSelect({
          startDate: col.date || '',
          endDate: col.date || '',
          startTime: toHhmm(latestStartMin),
          endTime: toHhmm(latestEndMin),
        });
      } else {
        onSlotClick?.({
          date: col.date,
          dayOfWeek: col.dayOfWeek,
          startTime: toHhmm(startMin),
          roomId: col.roomId,
          staffId: col.staffId,
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  const minGridWidthClass =
    viewType === 'day' && columns.length > 3
      ? 'min-w-[560px]'
      : 'min-w-0';

  return (
    <div className={`${DESKTOP_CONTAINERS.wide} bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden select-none [--time-axis-w:34px] md:[--time-axis-w:56px]`}>
      <div
        ref={scrollContainerRef}
        className="overflow-x-auto overflow-y-auto max-h-[calc(100dvh-14.5rem)]"
      >
        <div className={`w-full ${minGridWidthClass}`}>
          {/* 1. Sticky 상단 요일/날짜/종일 헤더 */}
          <div className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-2xs">
            <div
              className="grid"
              style={{
                gridTemplateColumns: `var(--time-axis-w) repeat(${columns.length}, minmax(0, 1fr))`,
              }}
            >
              <div className="py-1.5 md:py-2 px-0.5 md:px-1 border-r border-slate-200 flex items-end justify-center text-[9px] md:text-[10px] font-bold text-slate-400">
                <span className="hidden md:inline">KST</span>
                <span className="md:hidden">시</span>
              </div>
              {columns.map((col) => (
                <div
                  key={col.key}
                  className={`py-1.5 md:py-2 px-0.5 md:px-1 border-r border-slate-100 last:border-r-0 flex flex-col items-center justify-center min-w-0 ${
                    col.isToday ? 'bg-blue-50/40' : ''
                  }`}
                >
                  {col.subLabel && (
                    <span
                      className={`text-[10px] md:text-[11px] font-bold ${
                        col.isToday
                          ? 'text-blue-600'
                          : col.isSunday
                            ? 'text-rose-500'
                            : col.isSaturday
                              ? 'text-blue-600'
                              : 'text-slate-500'
                      }`}
                    >
                      {col.subLabel}
                    </span>
                  )}
                  <span
                    className={`mt-0.5 inline-flex items-center justify-center tabular-nums font-extrabold ${
                      col.subLabel
                        ? 'w-6 h-6 text-xs md:w-8 md:h-8 md:text-base rounded-full'
                        : 'text-[11px] md:text-sm py-0.5 md:py-1'
                    } ${
                      col.isToday
                        ? 'bg-blue-600 text-white shadow-xs'
                        : col.isSunday
                          ? 'text-rose-600'
                          : 'text-slate-900'
                    }`}
                  >
                    {col.label}
                  </span>
                </div>
              ))}
            </div>

            {/* 종일(All-Day) 배너 행 */}
            {hasAnyAllDay && (
              <CalendarTimeGridAllDayRow
                columns={columns}
                getAllDayEvents={(colKey) => columnBuckets.get(colKey)?.allDay ?? []}
                onEventClick={onEventClick}
                onOpenOverflow={setAllDayOverflowCol}
              />
            )}
          </div>

          {/* 2. 절대 좌표 시간축 그리드 본문 */}
          <div
            className="grid relative"
            style={{
              gridTemplateColumns: `var(--time-axis-w) repeat(${columns.length}, minmax(0, 1fr))`,
              height: `${gridHeightPx}px`,
            }}
          >
            {/* 좌측 시간 라벨 열 */}
            <div className="relative border-r border-slate-200 bg-slate-50/40">
              {hourMarks.map((h, idx) => (
                <div
                  key={h}
                  style={{ top: `${idx * HOUR_HEIGHT_PX}px`, height: `${HOUR_HEIGHT_PX}px` }}
                  className="absolute left-0 right-0 flex items-start justify-center"
                >
                  <span className="-mt-2 px-0.5 md:px-1 bg-white/80 rounded font-mono text-[9px] md:text-[10px] font-bold text-slate-500 tabular-nums">
                    <span className="hidden md:inline">{`${String(h).padStart(2, '0')}:00`}</span>
                    <span className="md:hidden">{h}</span>
                  </span>
                </div>
              ))}
            </div>

            {/* 컬럼별 트랙 */}
            {columns.map((col) => {
              const bucket = columnBuckets.get(col.key);
              const positionedList = bucket?.timed ?? [];

              return (
                <div
                  key={`track-${col.key}`}
                  onDragOver={(e) => handleTrackDragOver(e, col)}
                  onDragLeave={handleTrackDragLeave}
                  onDrop={(e) => handleTrackDrop(e, col)}
                  onPointerDown={(e) => handleTrackPointerDown(e, col)}
                  className={`relative border-r border-slate-100 last:border-r-0 ${
                    col.isToday ? 'bg-blue-50/15' : 'bg-white'
                  } ${!readOnly ? 'cursor-pointer' : ''}`}
                >
                  {/* 정시 실선 & 30분 점선 가이드 */}
                  {hourMarks.map((h, idx) => (
                    <div
                      key={h}
                      style={{ top: `${idx * HOUR_HEIGHT_PX}px`, height: `${HOUR_HEIGHT_PX}px` }}
                      className="absolute left-0 right-0 border-t border-slate-200/80 pointer-events-none"
                    >
                      <div className="h-1/2 border-b border-dashed border-slate-100" />
                    </div>
                  ))}

                  {/* 현재 시각 인디케이터 (오늘 컬럼만) */}
                  {col.isToday && nowTopPercent !== null && (
                    <div
                      style={{ top: `${nowTopPercent}%` }}
                      className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                      aria-hidden="true"
                    >
                      <span className="-ml-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 shadow-xs shrink-0" />
                      <div className="flex-1 h-0.5 bg-rose-500" />
                    </div>
                  )}

                  {/* 빈 슬롯 드래그 범위 선택 하이라이트 */}
                  {rangeDrag && rangeDrag.col.key === col.key && (
                    <div
                      style={{
                        top: `${((rangeDrag.startMin - startHour * 60) / 60) * HOUR_HEIGHT_PX}px`,
                        height: `${Math.max(
                          24,
                          ((rangeDrag.endMin - rangeDrag.startMin) / 60) * HOUR_HEIGHT_PX
                        )}px`,
                      }}
                      className="absolute left-1 right-1 z-10 rounded-lg bg-blue-500/15 border border-blue-500 pointer-events-none px-2 py-1"
                    >
                      <span className="text-[10px] font-bold text-blue-700 tabular-nums">
                        {toHhmm(rangeDrag.startMin)} ~ {toHhmm(rangeDrag.endMin)}
                      </span>
                    </div>
                  )}

                  {/* 드래그 이동 고스트 프리뷰 */}
                  {dragGhost && dragGhost.colKey === col.key && (
                    <div
                      style={{
                        top: `${((toMinutes(dragGhost.startTime) - startHour * 60) / 60) * HOUR_HEIGHT_PX}px`,
                        height: `${Math.max(
                          24,
                          ((toMinutes(dragGhost.endTime) - toMinutes(dragGhost.startTime)) / 60) *
                            HOUR_HEIGHT_PX
                        )}px`,
                      }}
                      className="absolute left-1 right-1 z-20 rounded-lg border-2 border-dashed border-blue-500 bg-blue-50/80 px-2 py-1 pointer-events-none shadow-sm"
                    >
                      <p className="text-[11px] font-extrabold text-blue-800 truncate">
                        {dragGhost.title}
                      </p>
                      <p className="text-[10px] font-mono text-blue-600 tabular-nums">
                        {dragGhost.startTime} ~ {dragGhost.endTime}
                      </p>
                    </div>
                  )}

                  {/* 이벤트 블록 렌더링 (절대 좌표 + 중첩 분할) */}
                  {positionedList.map((pos) => (
                    <CalendarTimeGridEventBlock
                      key={pos.event.id}
                      pos={pos}
                      viewType={viewType}
                      readOnly={readOnly}
                      isDesktopLayout={isDesktopLayout}
                      resizePreview={resizePreview}
                      onDragStart={handleDragStart}
                      onResizePointerDown={handleResizePointerDown}
                      onEventClick={onEventClick}
                      renderEventCard={renderEventCard}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 종일 일정 3건 초과 시 전체 일정 Modal */}
      <CalendarTimeGridAllDayModal
        overflow={allDayOverflowCol}
        onClose={() => setAllDayOverflowCol(null)}
        onEventClick={onEventClick}
      />
    </div>
  );
};
