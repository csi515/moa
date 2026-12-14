import React from 'react';
import { ScheduleService } from '@/core/services/scheduleService';
import type { Booking } from '@/core/types/schedule';
import { showToast } from '@/shared/feedback/uiFeedback';
import { Button, Input, Modal } from '@/shared/components';

export interface BookingChartModalProps {
  chartTarget: Booking | null;
  skinCondition: string;
  chartNote: string;
  onSkinConditionChange: (next: string) => void;
  onChartNoteChange: (next: string) => void;
  onClose: () => void;
}

export const BookingChartModal: React.FC<BookingChartModalProps> = ({
  chartTarget,
  skinCondition,
  chartNote,
  onSkinConditionChange,
  onChartNoteChange,
  onClose,
}) => (
  <Modal isOpen={Boolean(chartTarget)} onClose={onClose} title="시술 기록">
    <form
      className="p-6 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!chartTarget) return;
        ScheduleService.saveBooking({
          ...chartTarget,
          skinCondition: skinCondition.trim() || undefined,
          chartNote: chartNote.trim() || undefined,
        });
        onClose();
        showToast('시술 기록이 저장되었습니다.', 'success');
      }}
    >
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">피부 상태</label>
        <Input
          value={skinCondition}
          onChange={(e) => onSkinConditionChange(e.target.value)}
          className="min-h-[44px]"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">시술 메모</label>
        <textarea
          value={chartNote}
          onChange={(e) => onChartNoteChange(e.target.value)}
          rows={3}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
        />
      </div>
      <Button type="submit" variant="danger" className="w-full">
        저장
      </Button>
    </form>
  </Modal>
);
