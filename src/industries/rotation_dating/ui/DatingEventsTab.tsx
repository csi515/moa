import { Calendar, Edit3, Trash2 } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { Money } from '@/shared/components/ui/Money';
import { formatLocalDateTimeDisplay } from '@/shared/utils/localDate';
import type { EventProfitLossSummary } from '../domain/rotationEngine';
import type {
  DatingApplicationWithCustomer,
  DatingEventRow,
  DatingVenueRow,
} from '../services/rotationDatingService';
import { DatingFinanceAndNpsPanel } from './DatingFinanceAndNpsPanel';

export const DATING_STATUS_BADGE_MAP: Record<
  string,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  pending: { label: '서류 심사중', tone: 'warning' },
  approved: { label: '승인(입금대기)', tone: 'info' },
  waitlist: { label: '성비 대기열', tone: 'neutral' },
  confirmed: { label: '입금·좌석확정', tone: 'success' },
  checked_in: { label: '현장 출석', tone: 'success' },
  rejected: { label: '반려', tone: 'danger' },
  cancelled: { label: '취소', tone: 'danger' },
  recruiting: { label: '모집 중', tone: 'info' },
  ongoing: { label: '진행 중', tone: 'success' },
  voting: { label: '투표 진행', tone: 'warning' },
  finished: { label: '종료', tone: 'neutral' },
};

interface DatingEventsTabProps {
  orgId: string;
  events: DatingEventRow[];
  selectedEvent: DatingEventRow | null;
  selectedVenue: DatingVenueRow | null;
  eventApps: DatingApplicationWithCustomer[];
  pnlSummary: EventProfitLossSummary | null;
  onSelectEvent: (eventId: string) => void;
  onCreateEvent: () => void;
  onEditEvent: (ev: DatingEventRow) => void;
  onDeleteEvent: (ev: DatingEventRow) => void;
  onRefresh: () => Promise<void>;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export function DatingEventsTab({
  orgId,
  events,
  selectedEvent,
  selectedVenue,
  eventApps,
  pnlSummary,
  onSelectEvent,
  onCreateEvent,
  onEditEvent,
  onDeleteEvent,
  onRefresh,
  onToast,
}: DatingEventsTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="primary" onClick={onCreateEvent}>
          새 회차 개설
        </Button>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-8 h-8" />}
          title="개설된 로테이션 파티 회차가 없습니다"
          description="첫 회차를 개설해 신청 접수와 정산을 시작해 보세요."
          action={{ label: '새 회차 개설', onClick: onCreateEvent }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {events.map((ev) => {
            const badge = DATING_STATUS_BADGE_MAP[ev.status] ?? {
              label: ev.status,
              tone: 'neutral' as const,
            };
            const isSelected = selectedEvent?.id === ev.id;
            return (
              <div
                key={ev.id}
                className={`rounded-xl border p-4 bg-white space-y-2 ${
                  isSelected ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{ev.title}</span>
                  <StatusBadge status={badge.tone}>{badge.label}</StatusBadge>
                </div>
                <div className="text-xs text-slate-500">
                  일시: {formatLocalDateTimeDisplay(ev.event_date)} · 정원 남 {ev.max_male} / 여{' '}
                  {ev.max_female}
                </div>
                <div className="flex items-center justify-between pt-2 gap-2">
                  <span className="text-sm font-medium text-slate-700">
                    참가비 <Money amount={ev.price} />
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onEditEvent(ev)}
                      aria-label="회차 수정"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onDeleteEvent(ev)}
                      aria-label="회차 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onSelectEvent(ev.id)}
                    >
                      {isSelected ? '선택됨' : '선택'}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedEvent && pnlSummary && (
        <DatingFinanceAndNpsPanel
          organizationId={orgId}
          event={selectedEvent}
          venue={selectedVenue}
          applications={eventApps}
          estimatedPnl={pnlSummary}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      )}
    </div>
  );
}
