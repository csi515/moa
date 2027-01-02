import React from 'react';
import { Button, Modal, StatusBadge } from '@/shared/components/ui';
import type { CalendarEventItem } from '../types';
import { resolveEventColors } from '../utils/eventColors';

export interface TimeGridAllDayColumn {
  key: string;
  label: string;
  subLabel?: string;
  date?: string;
}

interface AllDayOverflowState<T = unknown> {
  title: string;
  events: CalendarEventItem<T>[];
}

interface CalendarTimeGridAllDayRowProps<T = unknown> {
  columns: TimeGridAllDayColumn[];
  getAllDayEvents: (colKey: string) => CalendarEventItem<T>[];
  onEventClick?: (event: CalendarEventItem<T>) => void;
  onOpenOverflow: (state: AllDayOverflowState<T>) => void;
}

export function CalendarTimeGridAllDayRow<T = unknown>({
  columns,
  getAllDayEvents,
  onEventClick,
  onOpenOverflow,
}: CalendarTimeGridAllDayRowProps<T>) {
  return (
    <div
      className="grid border-t border-slate-100 bg-slate-50/50"
      style={{
        gridTemplateColumns: `var(--time-axis-w) repeat(${columns.length}, minmax(0, 1fr))`,
      }}
    >
      <div className="py-1.5 px-0.5 md:px-1 border-r border-slate-200 flex items-center justify-center text-[9px] md:text-[10px] font-bold text-slate-400">
        종일
      </div>
      {columns.map((col) => {
        const allDayList = getAllDayEvents(col.key);
        return (
          <div
            key={`allday-${col.key}`}
            className="p-1 border-r border-slate-100 last:border-r-0 space-y-1 min-h-[30px]"
          >
            {allDayList.slice(0, 3).map((ev) => {
              const { palette, customStyle, accentStyle } = resolveEventColors(ev);
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onEventClick?.(ev)}
                  style={customStyle}
                  className={`w-full text-left px-1.5 py-0.5 rounded-md border text-[11px] font-bold truncate flex items-center gap-1 cursor-pointer transition-colors ${palette.bg} ${palette.border} ${palette.text}`}
                  title={ev.title}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      accentStyle ? '' : palette.dot
                    }`}
                    style={accentStyle}
                  />
                  <span className="truncate">{ev.title}</span>
                </button>
              );
            })}
            {allDayList.length > 3 && (
              <button
                type="button"
                onClick={() =>
                  onOpenOverflow({
                    title: col.date
                      ? `${Number(col.date.slice(5, 7))}월 ${Number(col.date.slice(8, 10))}일${col.subLabel ? ` (${col.subLabel})` : ''} 종일 일정`
                      : `${col.label} 종일 일정`,
                    events: allDayList,
                  })
                }
                className="w-full text-left px-1.5 py-0.5 rounded text-[10px] font-extrabold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
              >
                +{allDayList.length - 3}건 더보기
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface CalendarTimeGridAllDayModalProps<T = unknown> {
  overflow: AllDayOverflowState<T> | null;
  onClose: () => void;
  onEventClick?: (event: CalendarEventItem<T>) => void;
}

export function CalendarTimeGridAllDayModal<T = unknown>({
  overflow,
  onClose,
  onEventClick,
}: CalendarTimeGridAllDayModalProps<T>) {
  return (
    <Modal
      isOpen={Boolean(overflow)}
      onClose={onClose}
      title={overflow?.title ?? '종일 일정'}
      maxWidth="sm"
      intent="view"
      footer={
        <Button type="button" variant="secondary" onClick={onClose}>
          닫기
        </Button>
      }
    >
      <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto">
        {(overflow?.events ?? []).map((ev) => {
          const { palette, customStyle, accentStyle, isMuted } = resolveEventColors(ev);
          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => {
                onClose();
                onEventClick?.(ev);
              }}
              style={customStyle}
              className={`w-full text-left p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-colors min-h-[44px] ${palette.bg} ${palette.hoverBg} ${palette.border} ${
                isMuted ? 'opacity-65' : ''
              }`}
            >
              <span
                className={`w-1.5 h-8 rounded-full shrink-0 ${
                  accentStyle ? '' : palette.accentBar
                }`}
                style={accentStyle}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm font-extrabold truncate ${palette.text}`}>
                    {ev.title}
                  </span>
                  {ev.badgeText && (
                    <StatusBadge status="info" size="sm">
                      {ev.badgeText}
                    </StatusBadge>
                  )}
                </div>
                {ev.subtitle && (
                  <p className="text-xs text-slate-600 truncate mt-0.5">{ev.subtitle}</p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
