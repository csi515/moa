import React, { type DragEvent, type ReactNode } from 'react';
import type { CalendarEventItem } from '../types';
import { resolveEventColors } from '../utils/eventColors';
import type { PositionedCalendarEvent } from '../utils/timeGridLayout';

interface CalendarTimeGridEventBlockProps<T = unknown> {
  pos: PositionedCalendarEvent<T>;
  viewType: 'day' | '3day' | 'week';
  readOnly: boolean;
  isDesktopLayout: boolean;
  resizePreview: { eventId: string; endTime: string; heightPx: number } | null;
  onDragStart: (e: DragEvent<HTMLDivElement>, event: CalendarEventItem<T>) => void;
  onResizePointerDown: (
    e: React.PointerEvent<HTMLDivElement>,
    pos: PositionedCalendarEvent<T>
  ) => void;
  onEventClick?: (event: CalendarEventItem<T>) => void;
  renderEventCard?: (event: CalendarEventItem<T>, view: 'day' | '3day' | 'week') => ReactNode;
}

export function CalendarTimeGridEventBlock<T = unknown>({
  pos,
  viewType,
  readOnly,
  isDesktopLayout,
  resizePreview,
  onDragStart,
  onResizePointerDown,
  onEventClick,
  renderEventCard,
}: CalendarTimeGridEventBlockProps<T>) {
  const ev = pos.event;
  const isResizing = resizePreview?.eventId === ev.id;
  const displayEndTime = isResizing ? resizePreview.endTime : ev.endTime;
  const displayHeightPx = isResizing ? resizePreview.heightPx : pos.heightPx;
  const { palette, customStyle, accentStyle, isMuted } = resolveEventColors(ev);
  const isCompact = displayHeightPx < 42;
  const canDrag = !readOnly && isDesktopLayout && ev.isDraggable !== false;
  const canResize = !readOnly && isDesktopLayout && ev.isResizable !== false;

  return (
    <div
      data-calendar-event="true"
      draggable={canDrag}
      onDragStart={(e) => onDragStart(e, ev)}
      onClick={(e) => {
        e.stopPropagation();
        onEventClick?.(ev);
      }}
      style={{
        top: `${pos.topPx}px`,
        height: `${displayHeightPx}px`,
        left: `calc(${pos.leftPercent}% + 2px)`,
        width: `calc(${pos.widthPercent}% - 4px)`,
        ...(renderEventCard ? undefined : customStyle),
      }}
      className={`absolute z-10 rounded-lg overflow-hidden transition-shadow group ${
        canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      } ${isResizing ? 'ring-2 ring-blue-500 shadow-md z-30' : 'hover:shadow-md hover:z-20'} ${
        renderEventCard
          ? ''
          : `border ${palette.border} ${palette.bg} ${palette.hoverBg} ${
              isMuted ? 'opacity-65' : ''
            }`
      }`}
      title={`${ev.startTime}~${displayEndTime} ${ev.title}`}
    >
      {renderEventCard ? (
        <div className="h-full w-full overflow-hidden">
          {renderEventCard(ev, viewType)}
        </div>
      ) : (
        <div className="relative h-full flex">
          {/* 좌측 구글 캘린더 컬러 액센트 바 */}
          <span
            className={`w-1 shrink-0 ${accentStyle ? '' : palette.accentBar}`}
            style={accentStyle}
          />
          <div
            className={`flex-1 min-w-0 px-0.5 md:px-1.5 flex ${
              isCompact
                ? 'py-0.5 flex-row items-center justify-between gap-0.5 md:gap-1'
                : 'py-0.5 md:py-1 flex-col justify-start'
            }`}
          >
            <div className="flex items-center justify-between gap-1 leading-tight min-w-0">
              <span className={`text-[9px] md:text-[11px] font-extrabold truncate ${palette.text}`}>
                {ev.title}
              </span>
              {ev.capacity && !isCompact && (
                <span className="text-[9px] font-bold px-1 rounded bg-white/85 text-slate-700 tabular-nums shrink-0">
                  {ev.capacity.current}/{ev.capacity.max}
                </span>
              )}
            </div>

            {isCompact ? (
              <span className={`text-[10px] font-mono tabular-nums shrink-0 ${palette.subText}`}>
                {ev.startTime}
              </span>
            ) : (
              <>
                <span className={`text-[10px] font-mono truncate tabular-nums mt-0.5 ${palette.subText}`}>
                  {ev.startTime} ~ {displayEndTime}
                </span>
                {ev.subtitle && displayHeightPx >= 58 && (
                  <span className="text-[10px] text-slate-600 truncate mt-0.5">
                    {ev.subtitle}
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* 데스크탑 하단 리사이즈 핸들 */}
      {canResize && (
        <div
          onPointerDown={(e) => onResizePointerDown(e, pos)}
          className="absolute bottom-0 left-0 right-0 h-2 cursor-ns-resize opacity-0 group-hover:opacity-100 flex items-center justify-center bg-slate-900/5 hover:bg-blue-500/20 transition-opacity"
          title="드래그하여 종료 시간 변경"
        >
          <span className="w-6 h-0.5 rounded-full bg-slate-400" />
        </div>
      )}
    </div>
  );
}
