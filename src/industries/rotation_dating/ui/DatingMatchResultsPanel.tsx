import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, Copy, HeartHandshake, RefreshCw, Ticket } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { SummaryMetricCard } from '@/shared/components/ui/SummaryMetricCard';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { useAsyncLock } from '@/shared/hooks/useAsyncLock';
import { useClipboard } from '@/shared/hooks/useClipboard';
import { userFacingErrorMessage } from '@/shared/errors/userFacingError';
import {
  formatLocalDateTimeDisplay,
  formatRemainingCountdown,
} from '@/shared/utils/localDate';
import {
  listDatingMatchResultsAdmin,
  type DatingApplicationWithCustomer,
  type DatingEventRow,
  type DatingMatchResultsAdmin,
  type DatingVenueRow,
} from '../services/rotationDatingService';
import { issueDatingRejoinPass } from '../services/rotationDatingFinanceService';
import { buildDatingNoticeText } from '../domain/datingNoticeTemplates';

interface DatingMatchResultsPanelProps {
  organizationId: string;
  event: DatingEventRow;
  venue: DatingVenueRow | null;
  applications: DatingApplicationWithCustomer[];
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

const formatRevealRemaining = (revealAt: string, nowMs: number): string =>
  formatRemainingCountdown(revealAt, nowMs, {
    zeroLabel: '공개 시각 도달',
    alwaysShowHours: true,
  }) ?? '-';

export function DatingMatchResultsPanel({
  organizationId,
  event,
  venue,
  applications,
  onToast,
}: DatingMatchResultsPanelProps) {
  const [data, setData] = useState<DatingMatchResultsAdmin | null>(null);
  const [loading, setLoading] = useState(true);
  const [issuingAppId, setIssuingAppId] = useState<string | null>(null);
  const [issuedMap, setIssuedMap] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { runWithLock: runPassLock } = useAsyncLock();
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
      couponLabel: '재참가 10,000원 할인권 (유효기간 90일)',
    });
    void copy(text);
  };

  const handleIssueRejoinPass = async (app: DatingApplicationWithCustomer) => {
    await runPassLock(async () => {
      setIssuingAppId(app.id);
      try {
        const res = await issueDatingRejoinPass({
          organizationId,
          applicationId: app.id,
          passName: '로테이션 파티 재참가 1만원 할인권',
          validityDays: 90,
        });
        setIssuedMap((prev) => ({ ...prev, [app.id]: true }));
        onToast(
          res.alreadyIssued
            ? `${app.customer?.name ?? '참가자'}님께 이미 발급된 할인권이 있습니다.`
            : `${app.customer?.name ?? '참가자'}님께 재참가 할인권이 발급되었습니다. (만료: ${res.expiresAt ?? '90일'})`,
          res.alreadyIssued ? 'info' : 'success'
        );
      } catch (err) {
        onToast(userFacingErrorMessage(err, '할인권 발급에 실패했습니다.'), 'error');
      } finally {
        setIssuingAppId(null);
      }
    });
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
              공개 예정 시각: {formatLocalDateTimeDisplay(event.reveal_at)}
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="w-4 h-4 mr-1" /> 새로고침
          </Button>
        </div>

        {data && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-1">
            <SummaryMetricCard label="총 투표 수" value={`${data.total_votes}건`} />
            <SummaryMetricCard label="상호 매칭" value={`${data.mutual_match_count}커플`} variant="rose" />
            <SummaryMetricCard label="1지망 표" value={data.rank_stats.rank_1} />
            <SummaryMetricCard label="2지망 표" value={data.rank_stats.rank_2} />
            <SummaryMetricCard label="3지망 표" value={data.rank_stats.rank_3} />
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="text-sm font-semibold text-slate-900">쌍방 매칭 커플 목록</div>
        {loading ? (
          <PageListSkeleton rows={3} />
        ) : !data || data.matches.length === 0 ? (
          <EmptyState
            icon={<HeartHandshake className="w-7 h-7" />}
            title="아직 성사된 상호 매칭이 없습니다"
            description="투표가 완료되면 쌍방 매칭 결과가 여기에 집계됩니다."
          />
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
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="text-sm font-semibold text-slate-900">
            미매칭 확정·출석 참가자 ({unmatchedApps.length}명) — 할인권 1클릭 발급 및 안내문 복사
          </div>
          <div className="space-y-2">
            {unmatchedApps.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <span className="text-sm font-medium text-slate-800">
                  {app.seat_code ? `[${app.seat_code}] ` : ''}{app.customer?.name ?? '참가자'}
                </span>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={issuedMap[app.id] ? 'secondary' : 'primary'}
                    disabled={issuingAppId === app.id}
                    onClick={() => void handleIssueRejoinPass(app)}
                  >
                    <Ticket className="w-3.5 h-3.5 mr-1" />
                    {issuedMap[app.id] ? '발급 완료' : '할인권 발급'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopyUnmatchedNotice(app.customer?.name ?? '참가자')}
                  >
                    <Copy className="w-3.5 h-3.5 mr-1" /> 안내문 복사
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
