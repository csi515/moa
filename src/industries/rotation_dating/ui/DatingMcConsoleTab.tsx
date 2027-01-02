import { useMemo, useState } from 'react';
import { Clock, Printer, RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { Select } from '@/shared/components/ui/Select';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import {
  StandardDataTable,
  type StandardColumn,
} from '@/shared/components/ui/StandardDataTable';
import type { RotationScheduleResult, RotationSlot } from '../domain/rotationEngine';
import type {
  DatingApplicationWithCustomer,
  DatingEventRow,
} from '../services/rotationDatingService';
import { DATING_STATUS_BADGE_MAP } from './DatingEventsTab';

interface DatingMcConsoleTabProps {
  selectedEvent: DatingEventRow;
  eventApps: DatingApplicationWithCustomer[];
  displayedSlots: RotationSlot[];
  schedulePreview: RotationScheduleResult | null;
  requestedRoundsInput: string;
  roundDurationMinutes: string;
  countdownLabel: string | null;
  onRequestedRoundsChange: (v: string) => void;
  onRoundDurationChange: (v: string) => void;
  onGenerateSchedule: (checkedInOnly: boolean) => Promise<void>;
  onStartRound: (roundNo: number) => void;
  onMcTransition: (patch: Partial<Pick<DatingEventRow, 'status' | 'current_round' | 'round_ends_at'>>) => Promise<void>;
}

export function DatingMcConsoleTab({
  selectedEvent,
  eventApps,
  displayedSlots,
  schedulePreview,
  requestedRoundsInput,
  roundDurationMinutes,
  countdownLabel,
  onRequestedRoundsChange,
  onRoundDurationChange,
  onGenerateSchedule,
  onStartRound,
  onMcTransition,
}: DatingMcConsoleTabProps) {
  const [selectedRound, setSelectedRound] = useState<'all' | number>('all');

  const appById = useMemo(() => {
    const map = new Map<string, DatingApplicationWithCustomer>();
    for (const a of eventApps) map.set(a.id, a);
    return map;
  }, [eventApps]);

  const roundNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const s of displayedSlots) set.add(s.roundNo);
    return Array.from(set).sort((a, b) => a - b);
  }, [displayedSlots]);

  const visibleSlots = useMemo(() => {
    if (selectedRound === 'all') return displayedSlots;
    return displayedSlots.filter((s) => s.roundNo === selectedRound);
  }, [displayedSlots, selectedRound]);

  const columns = useMemo<StandardColumn<RotationSlot>[]>(() => {
    const formatParticipantLabel = (appId: string | null): string => {
      if (!appId) return '-';
      const app = appById.get(appId);
      if (!app) return '미상';
      const seat = app.seat_code ? `${app.seat_code} ` : '';
      const name = app.customer?.name ?? '참가자';
      return `${seat}${name}`;
    };

    return [
      {
        key: 'roundNo',
        header: '라운드',
        render: (s) => <span className="font-semibold tabular-nums">{s.roundNo}R</span>,
      },
      {
        key: 'tableNo',
        header: '테이블',
        render: (s) => (
          <span className="tabular-nums">{s.isBye ? '휴식(Bye)' : `T-${s.tableNo}`}</span>
        ),
      },
      {
        key: 'male',
        header: '남성 참가자',
        render: (s) => (
          <span className="font-medium text-slate-900">{formatParticipantLabel(s.maleAppId)}</span>
        ),
      },
      {
        key: 'female',
        header: '여성 참가자',
        render: (s) => (
          <span className="font-medium text-slate-900">{formatParticipantLabel(s.femaleAppId)}</span>
        ),
      },
      {
        key: 'status',
        header: '상태/충돌',
        render: (s) =>
          s.conflictReason ? (
            <StatusBadge status="warning" size="sm">{s.conflictReason}</StatusBadge>
          ) : s.isBye ? (
            <StatusBadge status="neutral" size="sm">휴식</StatusBadge>
          ) : (
            <StatusBadge status="success" size="sm">정상</StatusBadge>
          ),
      },
    ];
  }, [appById]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-slate-900">
              MC 실시간 진행 콘솔 — {selectedEvent.title}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
              <span>
                현재 상태: {DATING_STATUS_BADGE_MAP[selectedEvent.status]?.label ?? selectedEvent.status}
              </span>
              <span>·</span>
              <span>현재 라운드: {selectedEvent.current_round}R</span>
              {countdownLabel && (
                <StatusBadge
                  status={countdownLabel.startsWith('종료') ? 'warning' : 'success'}
                  size="sm"
                >
                  <Clock className="w-3 h-3" /> {countdownLabel}
                </StatusBadge>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              selectSize="sm"
              value={requestedRoundsInput}
              onChange={(e) => onRequestedRoundsChange(e.target.value)}
              className="w-28"
              aria-label="배정 라운드 수"
            >
              <option value="all">전체 라운드</option>
              <option value="3">3라운드</option>
              <option value="4">4라운드</option>
              <option value="5">5라운드</option>
              <option value="6">6라운드</option>
              <option value="8">8라운드</option>
            </Select>
            <Select
              selectSize="sm"
              value={roundDurationMinutes}
              onChange={(e) => onRoundDurationChange(e.target.value)}
              className="w-24"
              aria-label="라운드 시간"
            >
              <option value="10">10분</option>
              <option value="15">15분</option>
              <option value="20">20분</option>
              <option value="30">30분</option>
            </Select>
            <Button size="sm" variant="secondary" onClick={() => void onGenerateSchedule(false)}>
              <Sparkles className="w-4 h-4 mr-1" /> 확정 인원 배정
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void onGenerateSchedule(true)}>
              <RefreshCw className="w-4 h-4 mr-1" /> 출석자 재배정
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => onStartRound(Math.max(1, selectedEvent.current_round))}
            >
              라운드 시작
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => onStartRound(selectedEvent.current_round + 1)}
            >
              다음 (+1R)
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void onMcTransition({ status: 'voting', round_ends_at: null })}
            >
              투표 오픈
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void onMcTransition({ status: 'finished', round_ends_at: null })}
            >
              파티 종료
            </Button>
          </div>
        </div>
      </div>

      {displayedSlots.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 printable-area">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold text-slate-900">
              {schedulePreview
                ? `배정표 (${schedulePreview.totalRounds}라운드 · 총 ${displayedSlots.length}슬롯 · 잔여 충돌 ${schedulePreview.conflicts.length}건)`
                : `저장된 배정표 (${roundNumbers.length}라운드 · 총 ${displayedSlots.length}슬롯)`}
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              {schedulePreview && (
                <>
                  <StatusBadge status="success" size="sm">
                    충돌 회피 {schedulePreview.conflictStats.avoidedConflictCount}건
                  </StatusBadge>
                  <StatusBadge
                    status={schedulePreview.conflictStats.avoidanceRate >= 0.9 ? 'info' : 'warning'}
                    size="sm"
                  >
                    쾌적률 {Math.round(schedulePreview.conflictStats.avoidanceRate * 100)}%
                  </StatusBadge>
                </>
              )}
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5 mr-1" /> 배정표 인쇄
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 no-print">
            <Button
              size="sm"
              variant={selectedRound === 'all' ? 'primary' : 'outline'}
              onClick={() => setSelectedRound('all')}
            >
              전체 ({displayedSlots.length})
            </Button>
            {roundNumbers.map((rn) => (
              <Button
                key={rn}
                size="sm"
                variant={selectedRound === rn ? 'primary' : 'outline'}
                onClick={() => setSelectedRound(rn)}
              >
                {rn}R
              </Button>
            ))}
          </div>

          <StandardDataTable
            data={visibleSlots}
            columns={columns}
            density="compact"
            keyExtractor={(s, idx) => `${s.roundNo}-${s.tableNo ?? 'bye'}-${s.maleAppId ?? ''}-${s.femaleAppId ?? ''}-${idx}`}
            rowClassName={(s) => (s.conflictReason ? 'bg-amber-50' : '')}
            emptyTitle="배정된 슬롯이 없습니다"
          />
        </div>
      )}
    </div>
  );
}
