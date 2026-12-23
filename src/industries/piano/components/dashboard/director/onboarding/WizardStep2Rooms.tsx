import React from 'react';
import { DoorOpen, Trash2 } from 'lucide-react';
import { Button, Input } from '@/shared/components/ui';
import type { AcademyRoom } from '@/core/organizations/settingsTypes';

interface WizardStep2RoomsProps {
  rooms: AcademyRoom[];
  setRooms: React.Dispatch<React.SetStateAction<AcademyRoom[]>>;
  onRoomCountChange: (count: number) => void;
}

export const WizardStep2Rooms: React.FC<WizardStep2RoomsProps> = ({
  rooms,
  setRooms,
  onRoomCountChange,
}) => {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <DoorOpen className="w-4 h-4 text-slate-700" />
          2단계: 강의실 개수와 이름을 입력해 주세요
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          시간표 배치 시 사용할 강의실 목록입니다. 나중에 학원 설정에서도 수정할 수 있습니다.
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
        <span className="text-xs font-bold text-slate-700">강의실 개수</span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="강의실 개수 줄이기"
            disabled={rooms.length <= 1}
            onClick={() => onRoomCountChange(rooms.length - 1)}
          >
            -
          </Button>
          <span className="w-10 text-center text-sm font-bold text-slate-900 tabular-nums">
            {rooms.length}개
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="강의실 개수 늘리기"
            disabled={rooms.length >= 12}
            onClick={() => onRoomCountChange(rooms.length + 1)}
          >
            +
          </Button>
        </div>
      </div>

      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {rooms.map((room, idx) => (
          <div key={room.id} className="flex items-center gap-2">
            <span className="w-14 text-xs font-semibold text-slate-500 shrink-0">
              강의실 {idx + 1}
            </span>
            <Input
              type="text"
              inputSize="sm"
              placeholder={`예: 피아노 ${idx + 1}실`}
              value={room.name}
              onChange={(e) => {
                const val = e.target.value;
                setRooms((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                );
              }}
            />
            {rooms.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setRooms((prev) => prev.filter((_, i) => i !== idx))}
                aria-label={`강의실 ${idx + 1} 삭제`}
                className="text-slate-400 hover:text-rose-600 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
