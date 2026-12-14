import React from 'react';
import { Globe, Lock } from 'lucide-react';
import type { AcademyEventType } from '@/core/events';
import { Button, Input, Modal } from '@/shared/components';
import {
  COLOR_SWATCHES,
  type CalendarEventTypeOption,
  type WorkplaceEventFormState,
} from './workplaceCalendarTypes';

export interface WorkplaceEventModalProps {
  isOpen: boolean;
  isEditing: boolean;
  isMutating: boolean;
  form: WorkplaceEventFormState;
  eventTypeOptions: CalendarEventTypeOption[];
  enableParticipationFee: boolean;
  participationFeeHint?: string;
  onChange: (next: WorkplaceEventFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const WorkplaceEventModal: React.FC<WorkplaceEventModalProps> = ({
  isOpen,
  isEditing,
  isMutating,
  form,
  eventTypeOptions,
  enableParticipationFee,
  participationFeeHint,
  onChange,
  onClose,
  onSubmit,
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title={isEditing ? '일정 수정' : '일정 등록'}>
    <form onSubmit={onSubmit} className="p-6 space-y-4">
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1.5">공개 범위</label>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={form.visibility === 'private' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onChange({ ...form, visibility: 'private' })}
            leftIcon={<Lock className="w-3.5 h-3.5" />}
            className="min-h-[44px]"
          >
            나만 보기 (개인)
          </Button>
          <Button
            type="button"
            variant={form.visibility === 'public' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onChange({ ...form, visibility: 'public' })}
            leftIcon={<Globe className="w-3.5 h-3.5" />}
            className={`min-h-[44px] ${form.visibility === 'public' ? 'bg-teal-600 border-teal-600 hover:bg-teal-700' : ''}`}
          >
            사업장 전체 공개
          </Button>
        </div>
        <p className="text-[11px] text-slate-500 mt-1">
          {form.visibility === 'private'
            ? '비공개 일정은 본인만 볼 수 있으며, 등록 후에도 언제든 공개로 전환할 수 있습니다.'
            : '공개 일정은 같은 사업장의 모든 멤버가 캘린더에서 함께 확인할 수 있습니다.'}
        </p>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          일정명 <span className="text-rose-500">*</span>
        </label>
        <Input
          type="text"
          required
          placeholder="예: 개인 미팅, 정기 점검, 매장 행사"
          value={form.title}
          onChange={(e) => onChange({ ...form, title: e.target.value })}
          className="bg-slate-50 focus:bg-white font-bold min-h-[44px]"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">일정 일자</label>
          <Input
            type="date"
            required
            value={form.startDate}
            onChange={(e) => onChange({ ...form, startDate: e.target.value })}
            className="bg-slate-50 focus:bg-white min-h-[44px]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">분류 유형</label>
          <select
            value={form.type}
            onChange={(e) => onChange({ ...form, type: e.target.value as AcademyEventType })}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none min-h-[44px]"
          >
            {eventTypeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-xs font-semibold text-slate-700">종일 일정</span>
          <input
            type="checkbox"
            checked={form.isAllDay}
            onChange={(e) => onChange({ ...form, isAllDay: e.target.checked })}
            className="w-4 h-4 accent-teal-600 rounded cursor-pointer"
          />
        </label>
        {!form.isAllDay && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">시작 시간</label>
              <Input
                type="time"
                value={form.startTime}
                onChange={(e) => onChange({ ...form, startTime: e.target.value })}
                className="bg-white min-h-[40px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">종료 시간</label>
              <Input
                type="time"
                value={form.endTime}
                onChange={(e) => onChange({ ...form, endTime: e.target.value })}
                className="bg-white min-h-[40px]"
              />
            </div>
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">상세 내용 및 장소</label>
        <textarea
          rows={2}
          placeholder="장소, 메모, 준비사항 등..."
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none resize-none"
        />
      </div>

      {enableParticipationFee && (form.type === 'concert' || form.type === 'competition') && (
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            참가비 (₩) · 월 청구 합산용
          </label>
          <Input
            type="number"
            min={0}
            step={1000}
            value={form.participationFee || ''}
            onChange={(e) =>
              onChange({
                ...form,
                participationFee: Number(e.target.value) || 0,
              })
            }
            placeholder="0"
            className="bg-slate-50 focus:bg-white font-bold min-h-[44px]"
          />
          {participationFeeHint && (
            <p className="text-[10px] text-slate-400 mt-1">{participationFeeHint}</p>
          )}
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">표시 색상</label>
        <div className="flex gap-2">
          {COLOR_SWATCHES.map((c) => (
            <Button
              type="button"
              variant="ghost"
              key={c.hex}
              onClick={() => onChange({ ...form, color: c.hex })}
              aria-label={c.label}
              className={`w-8 h-8 min-h-0 p-0 rounded-xl border-2 transition-transform ${
                form.color === c.hex ? 'scale-110 border-slate-900' : 'border-transparent'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
        <Button type="button" variant="secondary" onClick={onClose}>
          취소
        </Button>
        <Button type="submit" disabled={isMutating}>
          {isMutating ? '저장 중...' : '저장'}
        </Button>
      </div>
    </form>
  </Modal>
);
