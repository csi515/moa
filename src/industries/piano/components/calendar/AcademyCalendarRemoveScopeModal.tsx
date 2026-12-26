import type { FC } from 'react';
import { Button, Modal } from '@/shared/components/ui';
import type { DayOfWeek } from '@/core/staff/workWindow';
import type { SlotPlacement } from '../schedule/pianoTimetablePlacement';

export interface RemoveScopeTarget {
  placement: SlotPlacement;
  day: DayOfWeek;
  dateIso: string;
  startTime: string;
}

interface AcademyCalendarRemoveScopeModalProps {
  target: RemoveScopeTarget | null;
  customerWord: string;
  onClose: () => void;
  onRemoveSingleDate: (target: RemoveScopeTarget) => void;
  onRemoveAllFuture: (target: RemoveScopeTarget) => void;
}

export const AcademyCalendarRemoveScopeModal: FC<AcademyCalendarRemoveScopeModalProps> = ({
  target,
  customerWord,
  onClose,
  onRemoveSingleDate,
  onRemoveAllFuture,
}) => {
  return (
    <Modal
      isOpen={Boolean(target)}
      onClose={onClose}
      title="주기적 일정 배치 제거"
      maxWidth="sm"
    >
      <div className="p-4 sm:p-5 space-y-3">
        {target && (
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong className="text-slate-900">{target.placement.student.name}</strong>{' '}
            {customerWord}의{' '}
            <strong className="text-slate-900">
              {target.dateIso} ({target.day}요일) {target.startTime}
            </strong>{' '}
            일정을 어떻게 제거할까요?
            <br />
            <span className="text-[11px] text-slate-400">
              (기존 출결 기록은 변경되지 않습니다.)
            </span>
          </p>
        )}
        <div className="space-y-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="md"
            className="w-full justify-start"
            onClick={() => {
              if (!target) return;
              onRemoveSingleDate(target);
            }}
          >
            이번 일정만 제거 ({target?.dateIso})
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="md"
            className="w-full justify-start"
            onClick={() => {
              if (!target) return;
              onRemoveAllFuture(target);
            }}
          >
            앞으로의 모든 일정 제거 (정규 시간표에서 해제)
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={onClose}
          >
            취소
          </Button>
        </div>
      </div>
    </Modal>
  );
};
