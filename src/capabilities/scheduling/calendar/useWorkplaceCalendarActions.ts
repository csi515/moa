import { useCreate, useDelete, useUpdate } from '@refinedev/core';
import type { EventVisibility } from '@/core/events';
import type { CalendarEventItem, CalendarSlotTarget } from '@/shared/components';
import type { WorkplaceEventFormState, WorkplaceEventRecord } from './workplaceCalendarTypes';
import { addOneHourHhmm } from './workplaceCalendarTypes';

interface UseWorkplaceCalendarActionsParams<TItem extends { kind: string }> {
  organizationId?: string;
  currentUserId: string | null;
  enableParticipationFee: boolean;
  editingEvent: WorkplaceEventRecord | null;
  newEvent: WorkplaceEventFormState;
  canManageEvent: (ev: WorkplaceEventRecord) => boolean;
  withLock: (fn: () => Promise<void>) => Promise<unknown>;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  onModalSaved: () => void;
  onRefetchEvents?: () => void;
  extractEvent: (calEv: CalendarEventItem<TItem>) => WorkplaceEventRecord | null;
}

/**
 * 캘린더 일정 생성/수정/이동/리사이즈/공개 전환/삭제 뮤테이션 전담 훅.
 */
export function useWorkplaceCalendarActions<TItem extends { kind: string }>({
  organizationId,
  currentUserId,
  enableParticipationFee,
  editingEvent,
  newEvent,
  canManageEvent,
  withLock,
  showToast,
  onModalSaved,
  onRefetchEvents,
  extractEvent,
}: UseWorkplaceCalendarActionsParams<TItem>) {
  const { mutateAsync: createEventAsync } = useCreate() as unknown as {
    mutateAsync: (args: unknown) => Promise<unknown>;
  };
  const { mutateAsync: updateEventAsync } = useUpdate() as unknown as {
    mutateAsync: (args: unknown) => Promise<unknown>;
  };
  const { mutateAsync: deleteEventAsync } = useDelete() as unknown as {
    mutateAsync: (args: unknown) => Promise<unknown>;
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvent.title.trim() || !organizationId) return;
    if (!newEvent.isAllDay && newEvent.endTime <= newEvent.startTime) {
      showToast('종료 시간은 시작 시간보다 뒤여야 합니다.', 'warning');
      return;
    }

    void withLock(async () => {
      try {
        const participationFee =
          enableParticipationFee &&
          (newEvent.type === 'concert' || newEvent.type === 'competition')
            ? Number(newEvent.participationFee) || undefined
            : undefined;

        const effectiveEndDate =
          newEvent.endDate && newEvent.endDate > newEvent.startDate
            ? newEvent.endDate
            : undefined;
        const nextMetadata: Record<string, unknown> = {
          ...(editingEvent?.rawMetadata ?? {}),
          isAllDay: newEvent.isAllDay,
          startTime: newEvent.isAllDay ? '09:00' : newEvent.startTime,
          endTime: newEvent.isAllDay ? '10:00' : newEvent.endTime,
        };
        if (effectiveEndDate) {
          nextMetadata.endDate = effectiveEndDate;
        } else {
          delete nextMetadata.endDate;
        }
        if (participationFee !== undefined) {
          nextMetadata.participationFee = participationFee;
        } else {
          delete nextMetadata.participationFee;
        }

        if (editingEvent) {
          await updateEventAsync({
            resource: 'events',
            id: editingEvent.id,
            meta: { schema: 'core' },
            values: {
              title: newEvent.title.trim(),
              start_date: newEvent.startDate,
              end_date: effectiveEndDate ?? null,
              event_type: newEvent.type,
              description: newEvent.description.trim() || null,
              color: newEvent.color,
              visibility: newEvent.visibility,
              metadata: nextMetadata,
            },
          });
          showToast(`'${newEvent.title.trim()}' 일정이 수정되었습니다.`, 'success');
        } else {
          await createEventAsync({
            resource: 'events',
            meta: { schema: 'core' },
            values: {
              organization_id: organizationId,
              title: newEvent.title.trim(),
              start_date: newEvent.startDate,
              end_date: effectiveEndDate ?? null,
              event_type: newEvent.type,
              description: newEvent.description.trim() || null,
              color: newEvent.color,
              owner_user_id: currentUserId,
              visibility: newEvent.visibility,
              metadata: nextMetadata,
            },
          });
          showToast(
            newEvent.visibility === 'private'
              ? `'${newEvent.title.trim()}' 개인 일정이 등록되었습니다.`
              : `'${newEvent.title.trim()}' 공개 일정이 등록되었습니다.`,
            'success'
          );
        }
        onModalSaved();
        onRefetchEvents?.();
      } catch {
        showToast(editingEvent ? '일정 수정에 실패했습니다.' : '일정 등록에 실패했습니다.', 'error');
      }
    });
  };

  const handleEventMove = async (
    calEv: CalendarEventItem<TItem>,
    target: CalendarSlotTarget
  ): Promise<boolean> => {
    const ev = extractEvent(calEv);
    if (!ev || !canManageEvent(ev)) return false;
    try {
      const nextDate = target.date || ev.startDate;
      const nextStartTime = target.startTime ?? ev.startTime ?? '09:00';
      const nextEndTime = target.startTime
        ? addOneHourHhmm(nextStartTime)
        : (ev.endTime ?? addOneHourHhmm(nextStartTime));
      const nextIsAllDay = target.startTime ? false : ev.isAllDay !== false;
      await updateEventAsync({
        resource: 'events',
        id: ev.id,
        meta: { schema: 'core' },
        values: {
          start_date: nextDate,
          metadata: {
            ...(ev.rawMetadata ?? {}),
            isAllDay: nextIsAllDay,
            startTime: nextStartTime,
            endTime: nextEndTime,
          },
        },
      });
      showToast('일정이 이동되었습니다.', 'success');
      onRefetchEvents?.();
      return true;
    } catch {
      showToast('일정 이동에 실패했습니다.', 'error');
      return false;
    }
  };

  const handleEventResize = async (
    calEv: CalendarEventItem<TItem>,
    target: { endTime: string }
  ): Promise<boolean> => {
    const ev = extractEvent(calEv);
    if (!ev || !canManageEvent(ev)) return false;
    try {
      await updateEventAsync({
        resource: 'events',
        id: ev.id,
        meta: { schema: 'core' },
        values: {
          metadata: {
            ...(ev.rawMetadata ?? {}),
            isAllDay: false,
            startTime: ev.startTime ?? '09:00',
            endTime: target.endTime,
          },
        },
      });
      showToast('일정 시간이 변경되었습니다.', 'success');
      onRefetchEvents?.();
      return true;
    } catch {
      showToast('일정 시간 변경에 실패했습니다.', 'error');
      return false;
    }
  };

  const handleToggleVisibility = (ev: WorkplaceEventRecord) => {
    const nextVisibility: EventVisibility = ev.visibility === 'private' ? 'public' : 'private';
    void withLock(async () => {
      try {
        await updateEventAsync({
          resource: 'events',
          id: ev.id,
          meta: { schema: 'core' },
          values: { visibility: nextVisibility },
        });
        showToast(
          nextVisibility === 'public'
            ? '전체에 공개되었습니다.'
            : '내 개인 일정(비공개)으로 전환되었습니다.',
          'success'
        );
        onRefetchEvents?.();
      } catch {
        showToast('공개 설정 변경에 실패했습니다.', 'error');
      }
    });
  };

  const handleDeleteEvent = (id: string) => {
    void withLock(async () => {
      try {
        await deleteEventAsync({
          resource: 'events',
          id,
          meta: { schema: 'core' },
        });
        showToast('일정이 삭제되었습니다.', 'info');
        onRefetchEvents?.();
      } catch {
        showToast('삭제에 실패했습니다.', 'error');
      }
    });
  };

  return {
    handleAddEvent,
    handleEventMove,
    handleEventResize,
    handleToggleVisibility,
    handleDeleteEvent,
  };
}
