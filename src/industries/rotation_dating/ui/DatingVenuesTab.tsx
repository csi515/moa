import { Edit3, MapPin, Trash2 } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Money } from '@/shared/components/ui/Money';
import type { DatingVenueRow } from '../services/rotationDatingService';

interface DatingVenuesTabProps {
  venues: DatingVenueRow[];
  onCreateVenue: () => void;
  onEditVenue: (v: DatingVenueRow) => void;
  onDeleteVenue: (v: DatingVenueRow) => void;
}

export function DatingVenuesTab({
  venues,
  onCreateVenue,
  onEditVenue,
  onDeleteVenue,
}: DatingVenuesTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="primary" onClick={onCreateVenue}>
          제휴 라운지 추가
        </Button>
      </div>
      {venues.length === 0 ? (
        <EmptyState
          icon={<MapPin className="w-8 h-8" />}
          title="등록된 제휴 라운지가 없습니다"
          description="대관료와 다과비를 입력해 회차 정산에 연결하세요."
          action={{ label: '제휴 라운지 추가', onClick: onCreateVenue }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {venues.map((v) => (
            <div key={v.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-slate-900">
                  {v.name} ({v.region ?? '지역 미지정'})
                </div>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEditVenue(v)}
                    aria-label="라운지 수정"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onDeleteVenue(v)}
                    aria-label="라운지 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
              <div className="text-xs text-slate-500">
                {v.address ?? '-'} · 수용 {v.capacity}명
              </div>
              <div className="text-xs text-slate-700 pt-1">
                대관료 <Money amount={v.rental_fee} /> · 1인 다과{' '}
                <Money amount={v.snack_cost_per_person} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
