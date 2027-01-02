import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  FileText,
  HeartHandshake,
  MapPin,
  Play,
  QrCode,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useApp } from '@/context/AppContext';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Modal } from '@/shared/components/ui/Modal';
import { Select } from '@/shared/components/ui/Select';
import { FormModal } from '@/shared/components/ui/FormModal';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { Money } from '@/shared/components/ui/Money';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { userFacingErrorMessage } from '@/shared/errors/userFacingError';
import { todayIsoLocal } from '@/shared/utils/localDate';
import {
  evaluateAccessAttempt,
  type BlacklistRecord,
} from '@/capabilities/customer_blacklist_guard/domain/blacklistGuardEngine';
import {
  calculateEventProfitLoss,
  generateRotationSchedule,
  type RotationParticipant,
  type RotationScheduleResult,
} from '../domain/rotationEngine';
import {
  cancelDatingApplication,
  createDatingEvent,
  createDatingVenue,
  createVerifyDocSignedUrl,
  deleteDatingEvent,
  deleteDatingVenue,
  getDatingOrgSettings,
  listDatingApplications,
  listDatingEvents,
  listDatingRotations,
  listDatingVenues,
  listExpiredDatingVerifyDocs,
  markDatingNoShowOrBlacklist,
  processDatingApplication,
  purgeExpiredDatingVerifyDoc,
  saveDatingRotations,
  setDatingCustomerVerification,
  updateDatingEvent,
  updateDatingEventLiveState,
  updateDatingOrgSettings,
  updateDatingVenue,
  type DatingApplicationWithCustomer,
  type DatingEventRow,
  type DatingOrgSettings,
  type DatingRotationRow,
  type DatingVenueRow,
  type DatingWaitlistCandidate,
  type ExpiredVerifyDocRow,
} from '../services/rotationDatingService';
import {
  FEE_PAYMENT_STATE_META,
  resolveFeePaymentState,
} from '@/shared/billing/feePaymentState';
import { confirmDatingApplicationWithFinance } from '../services/rotationDatingFinanceService';
import { broadcastDatingLiveState } from '../services/publicDatingService';
import { DatingShareQrModal } from './DatingShareQrModal';
import { DatingFinanceAndNpsPanel } from './DatingFinanceAndNpsPanel';
import { ConfirmWithFinanceModal } from './ConfirmWithFinanceModal';
import { DatingMatchResultsPanel } from './DatingMatchResultsPanel';
import {
  CancelAndWaitlistModal,
  DatingNoticeCopyModal,
  DatingOrgSettingsModal,
  EntryPassQrModal,
  VerifyDocReviewModal,
} from './DatingApplicationModals';

type HubTab = 'events' | 'applications' | 'mc' | 'matches' | 'venues';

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
  const [orgSettings, setOrgSettings] = useState<DatingOrgSettings>({
    noshowThreshold: 2,
    docRetentionDays: 30,
  });
  const [expiredDocs, setExpiredDocs] = useState<ExpiredVerifyDocRow[]>([]);

  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [schedulePreview, setSchedulePreview] = useState<RotationScheduleResult | null>(null);
  const [roundDurationMinutes, setRoundDurationMinutes] = useState('15');
  const [requestedRoundsInput, setRequestedRoundsInput] = useState('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Event / Venue modals
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [venueModalOpen, setVenueModalOpen] = useState(false);
  const [editingVenueId, setEditingVenueId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'event' | 'venue'; id: string; name: string } | null>(null);

  // Phase B application & settings modals
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState<DatingApplicationWithCustomer | null>(null);
  const [cancelTarget, setCancelTarget] = useState<DatingApplicationWithCustomer | null>(null);
  const [waitlistCandidate, setWaitlistCandidate] = useState<DatingWaitlistCandidate | null>(null);
  const [qrTarget, setQrTarget] = useState<DatingApplicationWithCustomer | null>(null);
  const [noticeTarget, setNoticeTarget] = useState<DatingApplicationWithCustomer | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<DatingApplicationWithCustomer | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);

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
      const [evRows, vnRows, appRows, settings] = await Promise.all([
        listDatingEvents(orgId),
        listDatingVenues(orgId),
        listDatingApplications(orgId),
        getDatingOrgSettings(orgId).catch(() => ({ noshowThreshold: 2, docRetentionDays: 30 })),
      ]);
      setEvents(evRows);
      setVenues(vnRows);
      setApplications(appRows);
      setOrgSettings(settings);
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

  // Build blacklist records from org customers for shared blacklistGuardEngine evaluation
  const blacklistRecords = useMemo<BlacklistRecord[]>(() => {
    if (!orgId) return [];
    const seen = new Set<string>();
    const records: BlacklistRecord[] = [];
    for (const app of applications) {
      const c = app.customer;
      if (!c || !c.is_blacklisted || seen.has(c.id)) continue;
      seen.add(c.id);
      records.push({
        id: c.id,
        tenant_id: orgId,
        target_name: c.name,
        target_phone: c.phone,
        severity: 'TEMPORARY_SUSPENSION',
        reason: 'OTHER',
        incident_summary: c.blacklist_reason ?? `노쇼 ${c.noshow_count}회 누적`,
        is_active: true,
        registered_by: 'staff',
        created_at: app.created_at,
      });
    }
    return records;
  }, [applications, orgId]);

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

  const openCreateEventModal = () => {
    setEditingEventId(null);
    setNewEventTitle('');
    setNewEventDate(`${defaultDate}T19:00`);
    setNewRevealAt(`${defaultDate}T22:30`);
    setNewMaxMale('10');
    setNewMaxFemale('10');
    setNewPrice('55000');
    setNewBankInfo('');
    setNewVenueId('');
    setEventModalOpen(true);
  };

  const openEditEventModal = (ev: DatingEventRow) => {
    setEditingEventId(ev.id);
    setNewEventTitle(ev.title);
    setNewEventDate(ev.event_date.slice(0, 16));
    setNewRevealAt(ev.reveal_at.slice(0, 16));
    setNewMaxMale(String(ev.max_male));
    setNewMaxFemale(String(ev.max_female));
    setNewPrice(String(ev.price));
    setNewBankInfo(ev.bank_info ?? '');
    setNewVenueId(ev.venue_id ?? '');
    setEventModalOpen(true);
  };

  const handleSaveEvent = async () => {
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
      const payload = {
        title: newEventTitle.trim(),
        theme: null,
        venue_id: newVenueId || null,
        event_date: `${newEventDate}:00+09:00`,
        max_male: maxMale || 10,
        max_female: maxFemale || 10,
        price: Math.max(0, price || 0),
        bank_info: newBankInfo.trim() || null,
        reveal_at: `${newRevealAt}:00+09:00`,
      };
      if (editingEventId) {
        const updated = await updateDatingEvent(orgId, editingEventId, payload);
        setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
        showToast('회차 정보가 수정되었습니다.', 'success');
      } else {
        const created = await createDatingEvent(orgId, payload);
        setEvents((prev) => [created, ...prev]);
        setSelectedEventId(created.id);
        showToast('새 로테이션 파티 회차가 개설되었습니다.', 'success');
      }
      setEventModalOpen(false);
    } catch (err) {
      showToast(userFacingErrorMessage(err, '회차 저장에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openCreateVenueModal = () => {
    setEditingVenueId(null);
    setNewVenueName('');
    setNewVenueRegion('');
    setNewVenueAddress('');
    setNewVenueCapacity('24');
    setNewVenueRentalFee('300000');
    setNewVenueSnackCost('12000');
    setVenueModalOpen(true);
  };

  const openEditVenueModal = (v: DatingVenueRow) => {
    setEditingVenueId(v.id);
    setNewVenueName(v.name);
    setNewVenueRegion(v.region ?? '');
    setNewVenueAddress(v.address ?? '');
    setNewVenueCapacity(String(v.capacity));
    setNewVenueRentalFee(String(v.rental_fee));
    setNewVenueSnackCost(String(v.snack_cost_per_person));
    setVenueModalOpen(true);
  };

  const handleSaveVenue = async () => {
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
      const payload = {
        name: newVenueName.trim(),
        region: newVenueRegion.trim() || null,
        address: newVenueAddress.trim() || null,
        capacity: capacity || 20,
        rental_fee: Math.max(0, rentalFee || 0),
        snack_cost_per_person: Math.max(0, snackCost || 0),
        contact_info: null,
      };
      if (editingVenueId) {
        const updated = await updateDatingVenue(orgId, editingVenueId, payload);
        setVenues((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
        showToast('제휴 라운지 정보가 수정되었습니다.', 'success');
      } else {
        const created = await createDatingVenue(orgId, payload);
        setVenues((prev) => [created, ...prev]);
        showToast('제휴 라운지가 등록되었습니다.', 'success');
      }
      setVenueModalOpen(false);
    } catch (err) {
      showToast(userFacingErrorMessage(err, '제휴 라운지 저장에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!orgId || !deleteTarget || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (deleteTarget.kind === 'event') {
        await deleteDatingEvent(orgId, deleteTarget.id);
        setEvents((prev) => prev.filter((e) => e.id !== deleteTarget.id));
        if (selectedEventId === deleteTarget.id) setSelectedEventId('');
        showToast('회차가 삭제되었습니다.', 'success');
      } else {
        await deleteDatingVenue(orgId, deleteTarget.id);
        setVenues((prev) => prev.filter((v) => v.id !== deleteTarget.id));
        showToast('제휴 라운지가 삭제되었습니다.', 'success');
      }
      setDeleteTarget(null);
    } catch (err) {
      showToast(userFacingErrorMessage(err, '삭제에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAppAction = async (appId: string, action: 'approve' | 'confirm' | 'reject' | 'check_in') => {
    setBusyId(appId);
    try {
      const res = await processDatingApplication(appId, action);
      if (!res.success) {
        const msg =
          res.error === 'CUSTOMER_BLACKLISTED'
            ? '블랙리스트 차단 대상자는 승인/확정할 수 없습니다. 차단을 해제한 뒤 다시 시도해 주세요.'
            : res.error ?? '상태 변경에 실패했습니다.';
        showToast(msg, 'error');
        return;
      }
      if (res.already_checked_in) {
        showToast('이미 체크인이 완료된 참가자입니다. (중복 체크인 차단)', 'warning');
      } else {
        showToast(
          res.status === 'waitlist'
            ? '성별 정원이 가득 차 대기열로 전환되었습니다.'
            : res.seat_code
              ? `확정 완료 (좌석: ${res.seat_code})`
              : '처리되었습니다.',
          'success'
        );
      }
      setQrTarget(null);
      await loadAll();
    } catch (err) {
      showToast(userFacingErrorMessage(err, '신청 처리 중 오류가 발생했습니다.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmWithFinance = async (payload: {
    applicationId: string;
    passId: string | null;
    discountAmount: number;
    recordLedger: boolean;
    paymentMethod: 'transfer' | 'card' | 'cash' | 'online';
  }) => {
    if (!orgId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await confirmDatingApplicationWithFinance({
        organizationId: orgId,
        applicationId: payload.applicationId,
        passId: payload.passId,
        discountAmount: payload.discountAmount,
        recordLedger: payload.recordLedger,
        paymentMethod: payload.paymentMethod,
        feePaidManual: true,
      });
      if (!res.success) {
        const msg =
          res.error === 'VOUCHER_ALREADY_DEDUCTED'
            ? '이미 할인권이 차감된 신청입니다. (중복 차감 차단)'
            : res.error === 'VOUCHER_UNAVAILABLE'
              ? '선택한 할인권/이용권의 잔여 횟수가 부족합니다.'
              : res.error === 'CUSTOMER_BLACKLISTED'
                ? '블랙리스트 차단 대상자는 확정할 수 없습니다.'
                : res.error ?? '확정 처리에 실패했습니다.';
        showToast(msg, 'error');
        return;
      }
      setConfirmTarget(null);
      showToast(
        res.status === 'waitlist'
          ? '성별 정원이 가득 차 대기열로 전환되었습니다. (할인권 미차감)'
          : `확정 완료${res.seat_code ? ` (좌석: ${res.seat_code})` : ''}${res.ledger_income_id ? ' · 원장 기록됨' : ''}`,
        'success'
      );
      await loadAll();
    } catch (err) {
      showToast(userFacingErrorMessage(err, '입금·확정 처리에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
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

  const handleSaveVerification = async (
    customerId: string,
    status: 'pending' | 'verified' | 'rejected',
    note: string
  ) => {
    if (!orgId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await setDatingCustomerVerification(orgId, customerId, status, note);
      setVerifyTarget(null);
      showToast('증빙 서류 심사 결과가 저장되었습니다.', 'success');
      await loadAll();
    } catch (err) {
      showToast(userFacingErrorMessage(err, '서류 심사 저장에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePurgeSingleDoc = async (customerId: string, storagePath: string) => {
    if (!orgId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await purgeExpiredDatingVerifyDoc(orgId, customerId, storagePath, orgSettings.docRetentionDays, 'manual_staff_purge');
      setVerifyTarget(null);
      showToast('증빙 서류가 파기되고 이력이 기록되었습니다.', 'success');
      await loadAll();
    } catch (err) {
      showToast(userFacingErrorMessage(err, '증빙 서류 파기에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNoShowOrBlacklist = async (
    customerId: string,
    action: 'noshow' | 'blacklist' | 'unblacklist'
  ) => {
    if (!orgId) return;
    setBusyId(customerId);
    try {
      const res = await markDatingNoShowOrBlacklist(orgId, customerId, action, undefined, orgSettings.noshowThreshold);
      if (action === 'noshow') {
        showToast(
          res.is_blacklisted
            ? `노쇼 ${res.noshow_count}회 누적 — 임계치(${res.threshold}회) 도달로 자동 차단되었습니다.`
            : `노쇼가 기록되었습니다. (${res.noshow_count}/${res.threshold}회)`,
          res.is_blacklisted ? 'warning' : 'success'
        );
      } else {
        showToast(action === 'blacklist' ? '블랙리스트로 지정되었습니다.' : '블랙리스트가 해제되었습니다.', 'success');
      }
      await loadAll();
    } catch (err) {
      showToast(userFacingErrorMessage(err, '처리 중 오류가 발생했습니다.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmCancel = async (
    appId: string,
    refundStatus: 'none' | 'pending' | 'refunded' | 'forfeited',
    reason: string
  ) => {
    if (!orgId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await cancelDatingApplication(orgId, appId, refundStatus, reason);
      showToast('신청이 취소되었습니다.', 'success');
      await loadAll();
      if (res.waitlistCandidate) {
        setWaitlistCandidate(res.waitlistCandidate);
      } else {
        setCancelTarget(null);
      }
    } catch (err) {
      showToast(userFacingErrorMessage(err, '취소 처리에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveOrgSettings = async (next: DatingOrgSettings) => {
    if (!orgId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const saved = await updateDatingOrgSettings(orgId, next);
      setOrgSettings(saved);
      setSettingsModalOpen(false);
      showToast('운영 정책 설정이 저장되었습니다.', 'success');
    } catch (err) {
      showToast(userFacingErrorMessage(err, '설정 저장에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckExpiredDocs = async (retentionDays: number) => {
    if (!orgId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const rows = await listExpiredDatingVerifyDocs(orgId, retentionDays);
      setExpiredDocs(rows);
      showToast(`파기 대상 증빙 서류 ${rows.length}건이 확인되었습니다.`, 'info');
    } catch (err) {
      showToast(userFacingErrorMessage(err, '만료 서류 조회에 실패했습니다.'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRunPurgeBatch = async (retentionDays: number) => {
    if (!orgId || expiredDocs.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    let purgedCount = 0;
    let failCount = 0;
    try {
      for (const item of expiredDocs) {
        try {
          await purgeExpiredDatingVerifyDoc(orgId, item.customer_id, item.verify_doc_url, retentionDays);
          purgedCount += 1;
        } catch {
          failCount += 1;
        }
      }
      setExpiredDocs([]);
      await loadAll();
      showToast(
        failCount > 0
          ? `일괄 파기 완료: 성공 ${purgedCount}건 / 실패 ${failCount}건`
          : `만료 서류 ${purgedCount}건이 일괄 파기되었습니다.`,
        failCount > 0 ? 'warning' : 'success'
      );
    } finally {
      setIsSubmitting(false);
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
    const requestedRounds = requestedRoundsInput === 'all' ? undefined : Number(requestedRoundsInput);
    const result = generateRotationSchedule(males, females, {
      requestedRounds,
      avoidConflicts: true,
    });
    setSchedulePreview(result);

    try {
      await saveDatingRotations(orgId, selectedEvent.id, result.slots);
      const reloaded = await listDatingRotations(orgId, selectedEvent.id);
      setSavedRotations(reloaded);
      const { avoidedConflictCount, conflictCount } = result.conflictStats;
      showToast(
        `총 ${result.totalRounds}라운드 저장 (회피 ${avoidedConflictCount}건 · 잔여 경고 ${conflictCount}건)`,
        'success'
      );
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
      void broadcastDatingLiveState(selectedEvent.id, patch);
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

  const countdownLabel =
    selectedEvent?.status === 'ongoing' ? formatCountdown(selectedEvent.round_ends_at, nowMs) : null;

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
          <p className="text-sm text-slate-500">
            선신청·서류 심사·자동 충돌회피 배정·QR 체크인·실시간 MC 콘솔·매칭 집계
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={tab === 'events' ? 'primary' : 'secondary'} onClick={() => setTab('events')}>
            <Calendar className="w-4 h-4 mr-1.5" /> 회차 · 정산
          </Button>
          <Button variant={tab === 'applications' ? 'primary' : 'secondary'} onClick={() => setTab('applications')}>
            <Users className="w-4 h-4 mr-1.5" /> 심사 큐 ({eventApps.length})
          </Button>
          <Button variant={tab === 'mc' ? 'primary' : 'secondary'} onClick={() => setTab('mc')}>
            <Play className="w-4 h-4 mr-1.5" /> 배정 · MC
          </Button>
          <Button variant={tab === 'matches' ? 'primary' : 'secondary'} onClick={() => setTab('matches')}>
            <HeartHandshake className="w-4 h-4 mr-1.5" /> 매칭 결과
          </Button>
          <Button variant={tab === 'venues' ? 'primary' : 'secondary'} onClick={() => setTab('venues')}>
            <MapPin className="w-4 h-4 mr-1.5" /> 제휴 라운지
          </Button>
          <Button variant="outline" onClick={() => setShareModalOpen(true)} aria-label="공개 신청 링크 및 QR">
            <QrCode className="w-4 h-4 mr-1" /> 공개 링크
          </Button>
          <Button variant="outline" onClick={() => setSettingsModalOpen(true)} aria-label="운영 정책 설정">
            <Settings className="w-4 h-4 mr-1" /> 정책
          </Button>
        </div>
      </div>

      {tab === 'events' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button variant="primary" onClick={openCreateEventModal}>새 회차 개설</Button>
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
                  <div className="flex items-center justify-between pt-2 gap-2">
                    <span className="text-sm font-medium text-slate-700">
                      참가비 <Money amount={ev.price} />
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => openEditEventModal(ev)} aria-label="회차 수정">
                        <Edit3 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteTarget({ kind: 'event', id: ev.id, name: ev.title })}
                        aria-label="회차 삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setSelectedEventId(ev.id)}>
                        {isSelected ? '선택됨' : '선택'}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {orgId && selectedEvent && pnlSummary && (
            <DatingFinanceAndNpsPanel
              organizationId={orgId}
              event={selectedEvent}
              venue={selectedVenue}
              applications={eventApps}
              estimatedPnl={pnlSummary}
              onRefresh={loadAll}
              onToast={showToast}
            />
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
                const accessCheck = c ? evaluateAccessAttempt(blacklistRecords, c.phone) : { isBlocked: false };
                const feeState = resolveFeePaymentState({
                  ledgerPaid: Boolean(app.ledger_income_id),
                  feePaidManual: app.fee_paid_manual,
                });
                const feeMeta = FEE_PAYMENT_STATE_META[feeState];
                return (
                  <div
                    key={app.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {c?.name ?? '신청자'} ({c?.gender === 'M' ? '남' : '여'}, {c?.birth_year})
                        </span>
                        <StatusBadge status={badge.tone}>{badge.label}</StatusBadge>
                        {app.seat_code && <StatusBadge status="neutral" size="sm">{app.seat_code}</StatusBadge>}
                        {(app.status === 'confirmed' || app.status === 'checked_in') && (
                          <StatusBadge status={feeMeta.status} size="sm">{feeMeta.label}</StatusBadge>
                        )}
                        {app.voucher_deducted_at && (
                          <StatusBadge status="info" size="sm">할인권 차감</StatusBadge>
                        )}
                        {c && c.noshow_count > 0 && (
                          <StatusBadge status="warning" size="sm">
                            노쇼 {c.noshow_count}/{orgSettings.noshowThreshold}
                          </StatusBadge>
                        )}
                        {(c?.is_blacklisted || accessCheck.isBlocked) && (
                          <StatusBadge status="danger" size="sm">
                            <ShieldAlert className="w-3 h-3" /> 차단됨
                          </StatusBadge>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        직업/직장: {c?.job_title ?? '-'} · {c?.company_name ?? '-'} · 연락처: {c?.phone ?? '-'}
                        {c?.verify_note ? ` · 심사 메모: ${c.verify_note}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {c && (
                        <Button size="sm" variant="outline" onClick={() => setVerifyTarget(app)}>
                          <FileText className="w-3.5 h-3.5 mr-1" /> 서류 심사
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => setNoticeTarget(app)}>
                        <Copy className="w-3.5 h-3.5 mr-1" /> 안내문
                      </Button>
                      {app.status === 'pending' && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={busyId === app.id}
                            onClick={() => void handleAppAction(app.id, 'approve')}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> 승인
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={busyId === app.id}
                            onClick={() => void handleAppAction(app.id, 'reject')}
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" /> 반려
                          </Button>
                        </>
                      )}
                      {(app.status === 'approved' || app.status === 'waitlist') && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busyId === app.id}
                          onClick={() => setConfirmTarget(app)}
                        >
                          입금·확정
                        </Button>
                      )}
                      {(app.status === 'confirmed' || app.status === 'checked_in') && !app.ledger_income_id && (
                        <Button size="sm" variant="outline" onClick={() => setConfirmTarget(app)}>
                          원장 기록
                        </Button>
                      )}
                      {(app.status === 'confirmed' || app.status === 'checked_in') && (
                        <Button size="sm" variant="secondary" onClick={() => setQrTarget(app)}>
                          <QrCode className="w-3.5 h-3.5 mr-1" /> QR 체크인
                        </Button>
                      )}
                      {c && app.status !== 'cancelled' && app.status !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === c.id}
                          onClick={() => void handleNoShowOrBlacklist(c.id, 'noshow')}
                        >
                          노쇼 +1
                        </Button>
                      )}
                      {c && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === c.id}
                          onClick={() =>
                            void handleNoShowOrBlacklist(c.id, c.is_blacklisted ? 'unblacklist' : 'blacklist')
                          }
                        >
                          <Ban className="w-3.5 h-3.5 mr-1" />
                          {c.is_blacklisted ? '차단 해제' : '차단'}
                        </Button>
                      )}
                      {app.status !== 'cancelled' && app.status !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            setWaitlistCandidate(null);
                            setCancelTarget(app);
                          }}
                        >
                          취소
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
                  value={requestedRoundsInput}
                  onChange={(e) => setRequestedRoundsInput(e.target.value)}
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
                  <Sparkles className="w-4 h-4 mr-1" /> 확정 인원 배정
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void handleGenerateAndSaveSchedule(true)}>
                  <RefreshCw className="w-4 h-4 mr-1" /> 출석자 재배정
                </Button>
                <Button size="sm" variant="primary" onClick={() => startRoundWithTimer(Math.max(1, selectedEvent.current_round))}>
                  라운드 시작
                </Button>
                <Button size="sm" variant="primary" onClick={() => startRoundWithTimer(selectedEvent.current_round + 1)}>
                  다음 (+1R)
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
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                <span>
                  {schedulePreview
                    ? `배정 결과 (${schedulePreview.totalRounds}라운드 · 잔여 충돌 ${schedulePreview.conflicts.length}건)`
                    : `저장된 배정표 (${displayedSlots.length}슬롯)`}
                </span>
                {schedulePreview && (
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge status="success" size="sm">
                      충돌 회피 {schedulePreview.conflictStats.avoidedConflictCount}건
                    </StatusBadge>
                    <StatusBadge status={schedulePreview.conflictStats.avoidanceRate >= 0.9 ? 'info' : 'warning'} size="sm">
                      쾌적률 {Math.round(schedulePreview.conflictStats.avoidanceRate * 100)}%
                    </StatusBadge>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                {displayedSlots.slice(0, 18).map((s, idx) => (
                  <div
                    key={idx}
                    className={`p-2 rounded border ${s.conflictReason ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`}
                  >
                    {s.roundNo}R · {s.isBye ? '휴식(Bye)' : `테이블 ${s.tableNo}`}
                    {s.conflictReason && <div className="text-amber-700 font-medium">{s.conflictReason}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'matches' && orgId && selectedEvent && (
        <DatingMatchResultsPanel
          organizationId={orgId}
          event={selectedEvent}
          venue={selectedVenue}
          applications={eventApps}
          onToast={showToast}
        />
      )}

      {tab === 'venues' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button variant="primary" onClick={openCreateVenueModal}>제휴 라운지 추가</Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {venues.map((v) => (
              <div key={v.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-slate-900">
                    {v.name} ({v.region ?? '지역 미지정'})
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => openEditVenueModal(v)} aria-label="라운지 수정">
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDeleteTarget({ kind: 'venue', id: v.id, name: v.name })}
                      aria-label="라운지 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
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
        title={editingEventId ? '로테이션 파티 회차 수정' : '새 로테이션 파티 회차 개설'}
        onSubmit={(e) => {
          e.preventDefault();
          void handleSaveEvent();
        }}
        submitLabel={editingEventId ? '수정 저장' : '개설'}
        isSubmitting={isSubmitting}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">파티 제목</label>
            <Input
              value={newEventTitle}
              onChange={(e) => setNewEventTitle(e.target.value)}
              placeholder="예: 강남 직장인 와인 로테이션 12기"
              required
            />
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
            <Input
              value={newBankInfo}
              onChange={(e) => setNewBankInfo(e.target.value)}
              placeholder="예: 신한 110-xxx-xxxxxx (주)모아파티"
            />
          </div>
          {venues.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">제휴 라운지 선택</label>
              <Select selectSize="sm" value={newVenueId} onChange={(e) => setNewVenueId(e.target.value)}>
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
        title={editingVenueId ? '제휴 라운지 수정' : '제휴 라운지 등록'}
        onSubmit={(e) => {
          e.preventDefault();
          void handleSaveVenue();
        }}
        submitLabel={editingVenueId ? '수정 저장' : '등록'}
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

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget?.kind === 'event' ? '회차 삭제 확인' : '제휴 라운지 삭제 확인'}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            <strong>{deleteTarget?.name}</strong> 항목을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>취소</Button>
            <Button variant="danger" disabled={isSubmitting} onClick={() => void handleConfirmDelete()}>
              삭제
            </Button>
          </div>
        </div>
      </Modal>

      <VerifyDocReviewModal
        key={verifyTarget?.id ?? 'verify-closed'}
        isOpen={Boolean(verifyTarget)}
        app={verifyTarget}
        onClose={() => setVerifyTarget(null)}
        onOpenSignedUrl={(path) => void handleOpenVerifyDoc(path)}
        onSaveVerification={handleSaveVerification}
        onPurgeDoc={handlePurgeSingleDoc}
        isSubmitting={isSubmitting}
      />

      <CancelAndWaitlistModal
        key={cancelTarget?.id ?? 'cancel-closed'}
        isOpen={Boolean(cancelTarget)}
        app={cancelTarget}
        waitlistCandidate={waitlistCandidate}
        onClose={() => {
          setCancelTarget(null);
          setWaitlistCandidate(null);
        }}
        onConfirmCancel={handleConfirmCancel}
        onApproveWaitlist={async (candidateAppId) => {
          await handleAppAction(candidateAppId, 'approve');
          setCancelTarget(null);
          setWaitlistCandidate(null);
        }}
        isSubmitting={isSubmitting}
      />

      <EntryPassQrModal
        key={qrTarget?.id ?? 'qr-closed'}
        isOpen={Boolean(qrTarget)}
        app={qrTarget}
        event={selectedEvent}
        onClose={() => setQrTarget(null)}
        onCheckIn={(appId) => handleAppAction(appId, 'check_in')}
        isSubmitting={Boolean(busyId)}
      />

      <DatingNoticeCopyModal
        key={noticeTarget?.id ?? 'notice-closed'}
        isOpen={Boolean(noticeTarget)}
        app={noticeTarget}
        event={selectedEvent}
        venue={selectedVenue}
        onClose={() => setNoticeTarget(null)}
        onToast={showToast}
      />

      <DatingOrgSettingsModal
        key={`${settingsModalOpen}-${orgSettings.noshowThreshold}-${orgSettings.docRetentionDays}`}
        isOpen={settingsModalOpen}
        settings={orgSettings}
        expiredDocs={expiredDocs}
        onClose={() => setSettingsModalOpen(false)}
        onSave={handleSaveOrgSettings}
        onCheckExpiredDocs={handleCheckExpiredDocs}
        onRunPurgeBatch={handleRunPurgeBatch}
        isSubmitting={isSubmitting}
      />

      {orgId && (
        <ConfirmWithFinanceModal
          key={confirmTarget?.id ?? 'confirm-closed'}
          isOpen={Boolean(confirmTarget)}
          organizationId={orgId}
          app={confirmTarget}
          event={selectedEvent}
          onClose={() => setConfirmTarget(null)}
          onConfirm={handleConfirmWithFinance}
          isSubmitting={isSubmitting}
        />
      )}

      <DatingShareQrModal
        isOpen={shareModalOpen}
        organizationName={currentOrganization?.name ?? '로테이션 소개팅'}
        publicCode={currentOrganization?.public_code}
        onClose={() => setShareModalOpen(false)}
        onToast={showToast}
      />
    </div>
  );
}
