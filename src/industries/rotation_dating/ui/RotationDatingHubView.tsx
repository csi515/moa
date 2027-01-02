import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, FileText, MapPin, Play, RefreshCw, Sparkles, Users, XCircle } from 'lucide-react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useApp } from '@/context/AppContext';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { FormModal } from '@/shared/components/ui/FormModal';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { Money } from '@/shared/components/ui/Money';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { userFacingErrorMessage } from '@/shared/errors/userFacingError';
import { todayIsoLocal } from '@/shared/utils/localDate';
import {
  calculateEventProfitLoss,
  generateRotationSchedule,
  type RotationParticipant,
  type RotationScheduleResult,
} from '../domain/rotationEngine';
import {
  createDatingEvent,
  createDatingVenue,
  createVerifyDocSignedUrl,
  listDatingApplications,
  listDatingEvents,
  listDatingRotations,
  listDatingVenues,
  processDatingApplication,
  saveDatingRotations,
  updateDatingEventLiveState,
  type DatingApplicationWithCustomer,
  type DatingEventRow,
  type DatingRotationRow,
  type DatingVenueRow,
} from '../services/rotationDatingService';

type HubTab = 'events' | 'applications' | 'mc' | 'venues';

const STATUS_BADGE_MAP: Record<string, { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }> = {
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

function formatCountdown(endsAt: string | null, nowMs: number): string | null {
  if (!endsAt) return null;
  const target = new Date(endsAt).getTime();
  if (!Number.isFinite(target)) return null;
  const diffSec = Math.max(0, Math.floor((target - nowMs) / 1000));
  const mm = String(Math.floor(diffSec / 60)).padStart(2, '0');
  const ss = String(diffSec % 60).padStart(2, '0');
  return diffSec === 0 ? '종료(00:00)' : `${mm}:${ss}`;
}

export function RotationDatingHubView() {
  const { currentOrganization } = useOrganization();
  const { showToast } = useApp();
  const orgId = currentOrganization?.id;

  const [tab, setTab] = useState<HubTab>('events');
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<DatingEventRow[]>([]);
  const [venues, setVenues] = useState<DatingVenueRow[]>([]);
  const [applications, setApplications] = useState<DatingApplicationWithCustomer[]>([]);
  const [savedRotations, setSavedRotations] = useState<DatingRotationRow[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [schedulePreview, setSchedulePreview] = useState<RotationScheduleResult | null>(null);
  const [roundDurationMinutes, setRoundDurationMinutes] = useState('15');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [venueModalOpen, setVenueModalOpen] = useState(false);

  const defaultDate = todayIsoLocal();
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState(`${defaultDate}T19:00`);
  const [newRevealAt, setNewRevealAt] = useState(`${defaultDate}T22:30`);
  const [newMaxMale, setNewMaxMale] = useState('10');
  const [newMaxFemale, setNewMaxFemale] = useState('10');
  const [newPrice, setNewPrice] = useState('55000');
  const [newBankInfo, setNewBankInfo] = useState('');
  const [newVenueId, setNewVenueId] = useState('');

  const [newVenueName, setNewVenueName] = useState('');
  const [newVenueRegion, setNewVenueRegion] = useState('');
  const [newVenueAddress, setNewVenueAddress] = useState('');
  const [newVenueCapacity, setNewVenueCapacity] = useState('24');
  const [newVenueRentalFee, setNewVenueRentalFee] = useState('300000');
  const [newVenueSnackCost, setNewVenueSnackCost] = useState('12000');

  const loadAll = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const [evRows, vnRows, appRows] = await Promise.all([
        listDatingEvents(orgId),
        listDatingVenues(orgId),
        listDatingApplications(orgId),
      ]);
      setEvents(evRows);
      setVenues(vnRows);
      setApplications(appRows);
      if (!selectedEventId && evRows.length > 0) {
        setSelectedEventId(evRows[0].id);
      }
    } catch (err) {
      showToast(userFacingErrorMessage(err, '소개팅 운영 데이터 조회에 실패했습니다.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [orgId, selectedEventId, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? events[0] ?? null,
    [events, selectedEventId]
  );

  // Persist & reload confirmed rotation schedule across page refreshes
  useEffect(() => {
    if (!orgId || !selectedEvent?.id) {
      setSavedRotations([]);
      return;
    }
    let cancelled = false;
    void listDatingRotations(orgId, selectedEvent.id)
      .then((rows) => {
        if (!cancelled) setSavedRotations(rows);
      })
      .catch(() => {
        if (!cancelled) setSavedRotations([]);
      });
    return () => {
      cancelled = true;
    };
  }, [orgId, selectedEvent?.id]);

  // 1-second timer tick only while an active round timer exists
  useEffect(() => {
    if (!selectedEvent?.round_ends_at || selectedEvent.status !== 'ongoing') return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [selectedEvent?.round_ends_at, selectedEvent?.status]);

  const eventApps = useMemo(
    () => (selectedEvent ? applications.filter((a) => a.event_id === selectedEvent.id) : []),
    [applications, selectedEvent]
  );

  const selectedVenue = useMemo(
    () => venues.find((v) => v.id === selectedEvent?.venue_id) ?? null,
    [venues, selectedEvent]
  );

  const pnlSummary = useMemo(() => {
    if (!selectedEvent) return null;
    const confirmedCount = eventApps.filter((a) => a.status === 'confirmed' || a.status === 'checked_in').length;
    return calculateEventProfitLoss({
      confirmedCount,
      ticketPrice: Number(selectedEvent.price || 0),
      venueRentalFee: Number(selectedVenue?.rental_fee || 0),
      snackCostPerPerson: Number(selectedVenue?.snack_cost_per_person || 0),
    });
  }, [selectedEvent, eventApps, selectedVenue]);

  const handleCreateEvent = async () => {
    if (!orgId || !newEventTitle.trim() || isSubmitting) return;
    const maxMale = Number(newMaxMale);
    const maxFemale = Number(newMaxFemale);
    const price = Number(newPrice);
    if (maxMale < 1 || maxFemale < 1 || price < 0) {
      showToast('정원은 1명 이상, 참가비는 0원 이상이어야 합니다.', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      const created = await createDatingEvent(orgId, {
        title: newEventTitle.trim(),
        theme: null,
        venue_id: newVenueId || null,
        event_date: `${newEventDate}:00+09:00`,
        max_male: maxMale || 10,
        max_female: maxFemale || 10,
        price: Math.max(0, price || 0),
        bank_info: newBankInfo.trim() || null,
        reveal_at: `${newRevealAt}:00+09:00`,
      });
      setEvents((prev) => [created, ...prev]);
      setSelectedEventId(created.id);
      setEventModalOpen(false);
      setNewEventTitle('');
      showToast('새 로테이션 파티 회차가 개설되었습니다.', 'success');
    } catch (err) {
      showToast(userFacingErrorMessage(err, '회차 개설에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateVenue = async () => {
    if (!orgId || !newVenueName.trim() || isSubmitting) return;
    const capacity = Number(newVenueCapacity);
    const rentalFee = Number(newVenueRentalFee);
    const snackCost = Number(newVenueSnackCost);
    if (capacity < 1 || rentalFee < 0 || snackCost < 0) {
      showToast('수용 인원은 1명 이상, 금액은 0원 이상이어야 합니다.', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      const created = await createDatingVenue(orgId, {
        name: newVenueName.trim(),
        region: newVenueRegion.trim() || null,
        address: newVenueAddress.trim() || null,
        capacity: capacity || 20,
        rental_fee: Math.max(0, rentalFee || 0),
        snack_cost_per_person: Math.max(0, snackCost || 0),
        contact_info: null,
      });
      setVenues((prev) => [created, ...prev]);
      setVenueModalOpen(false);
      setNewVenueName('');
      showToast('제휴 라운지가 등록되었습니다.', 'success');
    } catch (err) {
      showToast(userFacingErrorMessage(err, '제휴 라운지 등록에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAppAction = async (appId: string, action: 'approve' | 'confirm' | 'reject' | 'check_in') => {
    setBusyId(appId);
    try {
      const res = await processDatingApplication(appId, action);
      if (!res.success) {
        showToast(res.error ?? '상태 변경에 실패했습니다.', 'error');
        return;
      }
      showToast(
        res.status === 'waitlist'
          ? '성별 정원이 가득 차 대기열로 전환되었습니다.'
          : res.seat_code
            ? `확정 완료 (좌석: ${res.seat_code})`
            : '처리되었습니다.',
        'success'
      );
      await loadAll();
    } catch (err) {
      showToast(userFacingErrorMessage(err, '신청 처리 중 오류가 발생했습니다.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenVerifyDoc = async (docPath: string) => {
    try {
      const url = await createVerifyDocSignedUrl(docPath, 120);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(userFacingErrorMessage(err, '증빙 서류를 열지 못했습니다.'), 'error');
    }
  };

  const handleGenerateAndSaveSchedule = async (checkedInOnly: boolean) => {
    if (!orgId || !selectedEvent || isSubmitting) return;
    setIsSubmitting(true);
    const targetStatuses = checkedInOnly ? ['checked_in'] : ['confirmed', 'checked_in'];
    const pool = eventApps.filter((a) => targetStatuses.includes(a.status) && a.customer);

    const toParticipant = (a: DatingApplicationWithCustomer): RotationParticipant => ({
      applicationId: a.id,
      seatCode: a.seat_code ?? '-',
      name: a.customer?.name ?? '참가자',
      gender: a.customer?.gender ?? 'M',
      companyName: a.customer?.company_name,
      blockedKeywords: a.customer?.blocked_keywords ?? [],
    });

    const males = pool.filter((a) => a.customer?.gender === 'M').map(toParticipant);
    const females = pool.filter((a) => a.customer?.gender === 'F').map(toParticipant);
    const result = generateRotationSchedule(males, females);
    setSchedulePreview(result);

    try {
      await saveDatingRotations(orgId, selectedEvent.id, result.slots);
      const reloaded = await listDatingRotations(orgId, selectedEvent.id);
      setSavedRotations(reloaded);
      showToast(`총 ${result.totalRounds}라운드 배정표가 저장되었습니다. (충돌 경고 ${result.conflicts.length}건)`, 'success');
    } catch (err) {
      showToast(userFacingErrorMessage(err, '배정표 저장에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMcTransition = async (
    patch: Partial<Pick<DatingEventRow, 'status' | 'current_round' | 'round_ends_at'>>
  ) => {
    if (!orgId || !selectedEvent || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await updateDatingEventLiveState(orgId, selectedEvent.id, patch);
      setEvents((prev) => prev.map((e) => (e.id === selectedEvent.id ? { ...e, ...patch } : e)));
      setNowMs(Date.now());
      showToast('현장 진행 상태가 실시간 반영되었습니다.', 'success');
    } catch (err) {
      showToast(userFacingErrorMessage(err, '상태 전환에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const startRoundWithTimer = (nextRound: number) => {
    const minutes = Math.max(1, Number(roundDurationMinutes) || 15);
    const roundEndsAt = new Date(Date.now() + minutes * 60_000).toISOString();
    void handleMcTransition({
      status: 'ongoing',
      current_round: nextRound,
      round_ends_at: roundEndsAt,
    });
  };

  const countdownLabel = selectedEvent?.status === 'ongoing'
    ? formatCountdown(selectedEvent.round_ends_at, nowMs)
    : null;

  const displayedSlots = useMemo(() => {
    if (schedulePreview) return schedulePreview.slots;
    return savedRotations.map((r) => ({
      roundNo: r.round_no,
      tableNo: r.table_no,
      maleAppId: r.male_app_id,
      femaleAppId: r.female_app_id,
      isBye: r.is_bye,
      conflictReason: undefined as string | undefined,
    }));
  }, [schedulePreview, savedRotations]);

  if (loading) {
    return <PageListSkeleton rows={5} />;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 p-4 md:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">로테이션 소개팅 운영 허브</h1>
          <p className="text-sm text-slate-500">선신청·성비 심사·로테이션 배정·실시간 MC 콘솔·대관 손익 정산</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={tab === 'events' ? 'primary' : 'secondary'} onClick={() => setTab('events')}>
            <Calendar className="w-4 h-4 mr-1.5" /> 회차 · 정산
          </Button>
          <Button variant={tab === 'applications' ? 'primary' : 'secondary'} onClick={() => setTab('applications')}>
            <Users className="w-4 h-4 mr-1.5" /> 심사 큐 ({eventApps.length})
          </Button>
          <Button variant={tab === 'mc' ? 'primary' : 'secondary'} onClick={() => setTab('mc')}>
            <Play className="w-4 h-4 mr-1.5" /> 배정 · MC 콘솔
          </Button>
          <Button variant={tab === 'venues' ? 'primary' : 'secondary'} onClick={() => setTab('venues')}>
            <MapPin className="w-4 h-4 mr-1.5" /> 제휴 라운지
          </Button>
        </div>
      </div>

      {tab === 'events' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button variant="primary" onClick={() => setEventModalOpen(true)}>새 회차 개설</Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {events.map((ev) => {
              const badge = STATUS_BADGE_MAP[ev.status] ?? { label: ev.status, tone: 'neutral' as const };
              const isSelected = selectedEvent?.id === ev.id;
              return (
                <div
                  key={ev.id}
                  className={`rounded-xl border p-4 bg-white space-y-2 ${isSelected ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-200'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{ev.title}</span>
                    <StatusBadge status={badge.tone}>{badge.label}</StatusBadge>
                  </div>
                  <div className="text-xs text-slate-500">
                    일시: {ev.event_date.slice(0, 16).replace('T', ' ')} · 정원 남 {ev.max_male} / 여 {ev.max_female}
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-sm font-medium text-slate-700">
                      참가비 <Money amount={ev.price} />
                    </span>
                    <Button variant="secondary" size="sm" onClick={() => setSelectedEventId(ev.id)}>
                      {isSelected ? '선택됨' : '선택'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {selectedEvent && pnlSummary && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="text-sm font-semibold text-slate-800">선택 회차 손익 요약 ({selectedEvent.title})</div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div>총 참가비 매출: <span className="font-bold"><Money amount={pnlSummary.grossRevenue} /></span></div>
                <div>대관료: <span className="font-semibold"><Money amount={pnlSummary.venueRentalFee} /></span></div>
                <div>다과비 합계: <span className="font-semibold"><Money amount={pnlSummary.snackTotalCost} /></span></div>
                <div>예상 순수익: <span className="font-bold text-emerald-700"><Money amount={pnlSummary.netProfit} /></span></div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-3">
          {eventApps.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              선택된 회차의 참가 신청 내역이 없습니다.
            </div>
          ) : (
            <div className="space-y-2">
              {eventApps.map((app) => {
                const badge = STATUS_BADGE_MAP[app.status] ?? { label: app.status, tone: 'neutral' as const };
                const c = app.customer;
                return (
                  <div key={app.id} className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {c?.name ?? '신청자'} ({c?.gender === 'M' ? '남' : '여'}, {c?.birth_year})
                        </span>
                        <StatusBadge status={badge.tone}>{badge.label}</StatusBadge>
                        {app.seat_code && <StatusBadge status="neutral" size="sm">{app.seat_code}</StatusBadge>}
                      </div>
                      <div className="text-xs text-slate-500">
                        직업/직장: {c?.job_title ?? '-'} · {c?.company_name ?? '-'} · 연락처: {c?.phone ?? '-'}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {c?.verify_doc_url && (
                        <Button size="sm" variant="outline" onClick={() => void handleOpenVerifyDoc(c.verify_doc_url!)}>
                          <FileText className="w-4 h-4 mr-1" /> 증빙 서류
                        </Button>
                      )}
                      {app.status === 'pending' && (
                        <>
                          <Button size="sm" variant="primary" disabled={busyId === app.id} onClick={() => void handleAppAction(app.id, 'approve')}>
                            <CheckCircle2 className="w-4 h-4 mr-1" /> 서류 승인
                          </Button>
                          <Button size="sm" variant="danger" disabled={busyId === app.id} onClick={() => void handleAppAction(app.id, 'reject')}>
                            <XCircle className="w-4 h-4 mr-1" /> 반려
                          </Button>
                        </>
                      )}
                      {(app.status === 'approved' || app.status === 'waitlist') && (
                        <Button size="sm" variant="primary" disabled={busyId === app.id} onClick={() => void handleAppAction(app.id, 'confirm')}>
                          입금·좌석 확정
                        </Button>
                      )}
                      {app.status === 'confirmed' && (
                        <Button size="sm" variant="secondary" disabled={busyId === app.id} onClick={() => void handleAppAction(app.id, 'check_in')}>
                          현장 체크인
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'mc' && selectedEvent && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900">MC 실시간 진행 콘솔 — {selectedEvent.title}</div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                  <span>현재 상태: {STATUS_BADGE_MAP[selectedEvent.status]?.label ?? selectedEvent.status}</span>
                  <span>·</span>
                  <span>현재 라운드: {selectedEvent.current_round}R</span>
                  {countdownLabel && (
                    <StatusBadge status={countdownLabel.startsWith('종료') ? 'warning' : 'success'} size="sm">
                      <Clock className="w-3 h-3" /> {countdownLabel}
                    </StatusBadge>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  selectSize="sm"
                  value={roundDurationMinutes}
                  onChange={(e) => setRoundDurationMinutes(e.target.value)}
                  className="w-24"
                  aria-label="라운드 시간"
                >
                  <option value="10">10분</option>
                  <option value="15">15분</option>
                  <option value="20">20분</option>
                  <option value="30">30분</option>
                </Select>
                <Button size="sm" variant="secondary" onClick={() => void handleGenerateAndSaveSchedule(false)}>
                  <Sparkles className="w-4 h-4 mr-1" /> 확정 인원 자동 배정
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void handleGenerateAndSaveSchedule(true)}>
                  <RefreshCw className="w-4 h-4 mr-1" /> 출석자만 결원 재배정
                </Button>
                <Button size="sm" variant="primary" onClick={() => startRoundWithTimer(Math.max(1, selectedEvent.current_round))}>
                  라운드 시작
                </Button>
                <Button size="sm" variant="primary" onClick={() => startRoundWithTimer(selectedEvent.current_round + 1)}>
                  다음 이동 (+1R)
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void handleMcTransition({ status: 'voting', round_ends_at: null })}>
                  투표 오픈
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void handleMcTransition({ status: 'finished', round_ends_at: null })}>
                  파티 종료
                </Button>
              </div>
            </div>
          </div>

          {displayedSlots.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="text-sm font-semibold">
                {schedulePreview
                  ? `배정 결과 (${schedulePreview.totalRounds}라운드, 지인 충돌 경고 ${schedulePreview.conflicts.length}건)`
                  : `저장된 배정표 (${displayedSlots.length}슬롯)`}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                {displayedSlots.slice(0, 18).map((s, idx) => (
                  <div key={idx} className={`p-2 rounded border ${s.conflictReason ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`}>
                    {s.roundNo}R · {s.isBye ? '휴식(Bye)' : `테이블 ${s.tableNo}`}
                    {s.conflictReason && <div className="text-amber-700 font-medium">{s.conflictReason}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'venues' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button variant="primary" onClick={() => setVenueModalOpen(true)}>제휴 라운지 추가</Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {venues.map((v) => (
              <div key={v.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
                <div className="font-semibold text-slate-900">{v.name} ({v.region ?? '지역 미지정'})</div>
                <div className="text-xs text-slate-500">{v.address ?? '-'} · 수용 {v.capacity}명</div>
                <div className="text-xs text-slate-700 pt-1">
                  대관료 <Money amount={v.rental_fee} /> · 1인 다과 <Money amount={v.snack_cost_per_person} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <FormModal
        isOpen={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title="새 로테이션 파티 회차 개설"
        onSubmit={(e) => { e.preventDefault(); void handleCreateEvent(); }}
        submitLabel="개설"
        isSubmitting={isSubmitting}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">파티 제목</label>
            <Input value={newEventTitle} onChange={(e) => setNewEventTitle(e.target.value)} placeholder="예: 강남 직장인 와인 로테이션 12기" required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">행사 일시</label>
            <Input type="datetime-local" value={newEventDate} onChange={(e) => setNewEventDate(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">매칭 공개 시각</label>
            <Input type="datetime-local" value={newRevealAt} onChange={(e) => setNewRevealAt(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">남성 정원</label>
              <Input type="number" value={newMaxMale} onChange={(e) => setNewMaxMale(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">여성 정원</label>
              <Input type="number" value={newMaxFemale} onChange={(e) => setNewMaxFemale(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">참가비 (원)</label>
            <Input type="number" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">승인 시 안내 계좌</label>
            <Input value={newBankInfo} onChange={(e) => setNewBankInfo(e.target.value)} placeholder="예: 신한 110-xxx-xxxxxx (주)모아파티" />
          </div>
          {venues.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">제휴 라운지 선택</label>
              <Select
                selectSize="sm"
                value={newVenueId}
                onChange={(e) => setNewVenueId(e.target.value)}
              >
                <option value="">선택 안 함</option>
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </FormModal>

      <FormModal
        isOpen={venueModalOpen}
        onClose={() => setVenueModalOpen(false)}
        title="제휴 라운지 등록"
        onSubmit={(e) => { e.preventDefault(); void handleCreateVenue(); }}
        submitLabel="등록"
        isSubmitting={isSubmitting}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">라운지명</label>
            <Input value={newVenueName} onChange={(e) => setNewVenueName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">지역</label>
            <Input value={newVenueRegion} onChange={(e) => setNewVenueRegion(e.target.value)} placeholder="예: 강남역" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">상세 주소</label>
            <Input value={newVenueAddress} onChange={(e) => setNewVenueAddress(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">수용 인원</label>
              <Input type="number" value={newVenueCapacity} onChange={(e) => setNewVenueCapacity(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">대관료</label>
              <Input type="number" value={newVenueRentalFee} onChange={(e) => setNewVenueRentalFee(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">1인 다과비</label>
              <Input type="number" value={newVenueSnackCost} onChange={(e) => setNewVenueSnackCost(e.target.value)} />
            </div>
          </div>
        </div>
      </FormModal>
    </div>
  );
}

