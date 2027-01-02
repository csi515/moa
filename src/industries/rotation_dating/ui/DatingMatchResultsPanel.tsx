import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, Copy, HeartHandshake, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { useClipboard } from '@/shared/hooks/useClipboard';
import { userFacingErrorMessage } from '@/shared/errors/userFacingError';
import {
  listDatingMatchResultsAdmin,
  type DatingApplicationWithCustomer,
  type DatingEventRow,
  type DatingMatchResultsAdmin,
  type DatingVenueRow,
} from '../services/rotationDatingService';
import { buildDatingNoticeText } from '../domain/datingNoticeTemplates';

interface DatingMatchResultsPanelProps {
  organizationId: string;
  event: DatingEventRow;
  venue: DatingVenueRow | null;
  applications: DatingApplicationWithCustomer[];
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

function formatRevealRemaining(revealAt: string, nowMs: number): string {
  const target = new Date(revealAt).getTime();
  if (!Number.isFinite(target)) return '-';
  const diffSec = Math.max(0, Math.floor((target - nowMs) / 1000));
  if (diffSec === 0) return '공개 시각 도달';
  const hh = Math.floor(diffSec / 3600);
  const mm = Math.floor((diffSec % 3600) / 60);
  const ss = diffSec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function DatingMatchResultsPanel({
  organizationId,
  event,
  venue,
  applications,
  onToast,
}: DatingMatchResultsPanelProps) {
  const [data, setData] = useState<DatingMatchResultsAdmin | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { copied, copy } = useClipboard({
    onSuccess: () => onToast('안내문이 클립보드에 복사되었습니다.', 'success'),
    onError: () => onToast('복사에 실패했습니다. 직접 선택해 복사해 주세요.', 'error'),
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listDatingMatchResultsAdmin(organizationId, event.id);
      setData(res);
    } catch (err) {
      onToast(userFacingErrorMessage(err, '매칭 결과 조회에 실패했습니다.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [organizationId, event.id, onToast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!data || data.is_revealed) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [data]);

  const matchedAppIds = new Set<string>();
  data?.matches.forEach((m) => {
    matchedAppIds.add(m.app_a_id);
    matchedAppIds.add(m.app_b_id);
  });

  const unmatchedApps = applications.filter(
    (a) => (a.status === 'confirmed' || a.status === 'checked_in') && !matchedAppIds.has(a.id)
  );

  const handleCopyRevealNotice = (participantName: string) => {
    const text = buildDatingNoticeText('match_reveal', {
      venueName: venue?.name ?? '모아 파티',
      venueAddress: venue?.address,
      eventTitle: event.title,
      eventDate: event.event_date,
      participantName,
      revealAt: event.reveal_at,
    });
    void copy(text);
  };

  const handleCopyUnmatchedNotice = (participantName: string) => {
    const text = buildDatingNoticeText('unmatched_rejoin', {
      venueName: venue?.name ?? '모아 파티',
      eventTitle: event.title,
      eventDate: event.event_date,
      participantName,
      couponLabel: '재참가 10,000원 할인권',
    });
    void copy(text);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-rose-600" />
              <span className="font-semibold text-slate-900">매칭 결과 집계 — {event.title}</span>
              {data && (
                <StatusBadge status={data.is_revealed ? 'success' : 'warning'} size="sm">
                  <Clock className="w-3 h-3" />
                  {data.is_revealed ? '공개 완료' : `공개 대기 ${formatRevealRemaining(data.reveal_at, nowMs)}`}
                </StatusBadge>
              )}
            </div>
            <div className="text-xs text-slate-500">
              공개 예정 시각: {event.reveal_at.slice(0, 16).replace('T', ' ')}
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="w-4 h-4 mr-1" /> 새로고침
          </Button>
        </div>

        {data && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-1 text-sm">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">총 투표 수</div>
              <div className="text-lg font-bold tabular-nums text-slate-900">{data.total_votes}건</div>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
              <div className="text-xs text-rose-700">상호 매칭</div>
              <div className="text-lg font-bold tabular-nums text-rose-700">{data.mutual_match_count}커플</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">1지망 표</div>
              <div className="text-lg font-bold tabular-nums text-slate-900">{data.rank_stats.rank_1}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">2지망 표</div>
              <div className="text-lg font-bold tabular-nums text-slate-900">{data.rank_stats.rank_2}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">3지망 표</div>
              <div className="text-lg font-bold tabular-nums text-slate-900">{data.rank_stats.rank_3}</div>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="text-sm font-semibold text-slate-900">쌍방 매칭 커플 목록</div>
        {loading ? (
          <PageListSkeleton rows={3} />
        ) : !data || data.matches.length === 0 ? (
          <div className="text-sm text-slate-500 py-6 text-center rounded-lg border border-dashed border-slate-300">
            아직 성사된 상호 매칭이 없습니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.matches.map((m) => (
              <div key={m.pair_key} className="rounded-lg border border-rose-200 bg-rose-50/40 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-900">
                    {m.app_a_seat ? `[${m.app_a_seat}] ` : ''}{m.app_a_name} ({m.app_a_rank}지망)
                  </span>
                  <HeartHandshake className="w-4 h-4 text-rose-600 shrink-0" />
                  <span className="font-semibold text-slate-900">
                    {m.app_b_seat ? `[${m.app_b_seat}] ` : ''}{m.app_b_name} ({m.app_b_rank}지망)
                  </span>
                </div>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleCopyRevealNotice(`${m.app_a_name}·${m.app_b_name}`)}>
                    {copied ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                    공개 안내 복사
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {unmatchedApps.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
          <div className="text-sm font-semibold text-slate-900">
            미매칭 확정·출석 참가자 ({unmatchedApps.length}명) — 재참가 혜택 안내
          </div>
          <div className="flex flex-wrap gap-2">
            {unmatchedApps.map((app) => (
              <Button
                key={app.id}
                size="sm"
                variant="secondary"
                onClick={() => handleCopyUnmatchedNotice(app.customer?.name ?? '참가자')}
              >
                <Copy className="w-3.5 h-3.5 mr-1" />
                {app.seat_code ? `[${app.seat_code}] ` : ''}{app.customer?.name ?? '참가자'}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
