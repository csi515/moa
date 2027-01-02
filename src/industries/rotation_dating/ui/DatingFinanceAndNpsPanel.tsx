import { useCallback, useEffect, useState } from 'react';
import { Lock, MessageSquareHeart, PlusCircle, RefreshCw, Sparkles, Wallet } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { Money } from '@/shared/components/ui/Money';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { FormModal } from '@/shared/components/ui/FormModal';
import { ToggleSwitch } from '@/shared/components/ui/ToggleSwitch';
import {
  FEE_PAYMENT_STATE_META,
  resolveFeePaymentState,
} from '@/shared/billing/feePaymentState';
import {
  computeRewardPoints,
  validatePointsPolicySettings,
  type PointsPolicySettings,
} from '@/shared/loyalty/pointsPolicySettings';
import type { NpsSummaryResult } from '@/capabilities/nps_survey_collector/domain/npsSurveyEngine';
import { userFacingErrorMessage } from '@/shared/errors/userFacingError';
import type {
  DatingApplicationWithCustomer,
  DatingEventRow,
  DatingVenueRow,
} from '../services/rotationDatingService';
import {
  closeDatingEventPnl,
  ensureDatingEventNpsCampaign,
  fetchDatingNpsSummary,
  getOrgPointsPolicy,
  listDatingEventLedgerSummary,
  recordDatingEventExpense,
  updateOrgPointsPolicy,
  type DatingEventLedgerSummary,
} from '../services/rotationDatingFinanceService';
import type { EventProfitLossSummary } from '../domain/rotationEngine';

interface DatingFinanceAndNpsPanelProps {
  organizationId: string;
  event: DatingEventRow;
  venue: DatingVenueRow | null;
  applications: DatingApplicationWithCustomer[];
  estimatedPnl: EventProfitLossSummary;
  onRefresh: () => Promise<void>;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export function DatingFinanceAndNpsPanel({
  organizationId,
  event,
  venue,
  applications,
  estimatedPnl,
  onRefresh,
  onToast,
}: DatingFinanceAndNpsPanelProps) {
  const [loading, setLoading] = useState(true);
  const [ledger, setLedger] = useState<DatingEventLedgerSummary | null>(null);
  const [pointsPolicy, setPointsPolicy] = useState<PointsPolicySettings>({
    enabled: false,
    earnEnabled: false,
    earnRatePercent: 1,
  });
  const [npsSummary, setNpsSummary] = useState<NpsSummaryResult | null>(null);
  const [busy, setBusy] = useState(false);

  // Expense modal state
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expKind, setExpKind] = useState<'venue_rental' | 'snack' | 'other'>('venue_rental');
  const [expAmount, setExpAmount] = useState(String(venue?.rental_fee ?? 0));
  const [expDesc, setExpDesc] = useState('');
  const [expMethod, setExpMethod] = useState<'transfer' | 'card' | 'cash'>('transfer');

  // Points policy modal state
  const [pointsModalOpen, setPointsModalOpen] = useState(false);
  const [draftPoints, setDraftPoints] = useState<PointsPolicySettings>(pointsPolicy);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const [led, pts] = await Promise.all([
        listDatingEventLedgerSummary(organizationId, event.id),
        getOrgPointsPolicy(organizationId).catch(() => ({
          enabled: false,
          earnEnabled: false,
          earnRatePercent: 1,
        })),
      ]);
      setLedger(led);
      setPointsPolicy(pts);
      setDraftPoints(pts);

      if (event.nps_campaign_id) {
        const summary = await fetchDatingNpsSummary(organizationId, event.nps_campaign_id);
        setNpsSummary(summary);
      } else {
        setNpsSummary(null);
      }
    } catch (err) {
      onToast(userFacingErrorMessage(err, '정산·설문 요약 조회에 실패했습니다.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [organizationId, event.id, event.nps_campaign_id, onToast]);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const confirmedApps = applications.filter(
    (a) => a.status === 'confirmed' || a.status === 'checked_in'
  );
  const feeCounts = confirmedApps.reduce(
    (acc, a) => {
      const st = resolveFeePaymentState({
        ledgerPaid: Boolean(a.ledger_income_id),
        feePaidManual: a.fee_paid_manual,
      });
      acc[st] += 1;
      return acc;
    },
    { ledger_paid: 0, manual_paid: 0, unpaid: 0 }
  );

  const isClosed = Boolean(event.pnl_closed_at);

  const handleRecordExpense = async () => {
    const amount = Number(expAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      onToast('지출 금액은 1원 이상 입력해 주세요.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const res = await recordDatingEventExpense({
        organizationId,
        eventId: event.id,
        kind: expKind,
        amount,
        description: expDesc.trim(),
        paymentMethod: expMethod,
      });
      if (!res.success) {
        onToast(res.error === 'PNL_ALREADY_CLOSED' ? '이미 마감된 회차입니다.' : '지출 등록 실패', 'error');
        return;
      }
      setExpenseModalOpen(false);
      onToast('회차 지출이 원장에 기록되었습니다.', 'success');
      await loadFinance();
    } catch (err) {
      onToast(userFacingErrorMessage(err, '지출 등록에 실패했습니다.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClosePnl = async () => {
    setBusy(true);
    try {
      const res = await closeDatingEventPnl(organizationId, event.id);
      if (!res.success) {
        onToast(res.error === 'PNL_ALREADY_CLOSED' ? '이미 손익 마감이 완료되었습니다.' : '마감에 실패했습니다.', 'warning');
        return;
      }
      onToast('회차 손익 마감이 확정되었습니다.', 'success');
      await onRefresh();
      await loadFinance();
    } catch (err) {
      onToast(userFacingErrorMessage(err, '회차 마감 처리에 실패했습니다.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleLinkNps = async () => {
    setBusy(true);
    try {
      const res = await ensureDatingEventNpsCampaign(organizationId, event.id);
      onToast(
        res.created ? '만족도(NPS) 설문 캠페인이 생성·연결되었습니다.' : '이미 연결된 설문 캠페인이 있습니다.',
        'success'
      );
      await onRefresh();
      await loadFinance();
    } catch (err) {
      onToast(userFacingErrorMessage(err, 'NPS 설문 연결에 실패했습니다.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePoints = async () => {
    const errMsg = validatePointsPolicySettings(draftPoints);
    if (errMsg) {
      onToast(errMsg, 'warning');
      return;
    }
    setBusy(true);
    try {
      const saved = await updateOrgPointsPolicy(organizationId, draftPoints);
      setPointsPolicy(saved);
      setPointsModalOpen(false);
      onToast('공통 포인트/리워드 정책이 저장되었습니다.', 'success');
    } catch (err) {
      onToast(userFacingErrorMessage(err, '포인트 정책 저장에 실패했습니다.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <PageListSkeleton rows={3} />;
  }

  const samplePoints = computeRewardPoints(event.price, pointsPolicy.earnRatePercent);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Wallet className="w-4 h-4 text-slate-700" />
            <span className="text-sm font-semibold text-slate-900">
              원장 기반 손익 마감 — {event.title}
            </span>
            <StatusBadge status={isClosed ? 'success' : 'info'} size="sm">
              {isClosed ? <><Lock className="w-3 h-3" /> 마감 확정</> : '마감 전'}
            </StatusBadge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => void loadFinance()} disabled={busy}>
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> 새로고침
            </Button>
            {!isClosed && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setExpKind('venue_rental');
                    setExpAmount(String(venue?.rental_fee ?? 0));
                    setExpDesc('');
                    setExpenseModalOpen(true);
                  }}
                >
                  <PlusCircle className="w-3.5 h-3.5 mr-1" /> 지출 등록
                </Button>
                <Button size="sm" variant="primary" disabled={busy} onClick={() => void handleClosePnl()}>
                  <Lock className="w-3.5 h-3.5 mr-1" /> 회차 손익 마감
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-500">원장 입금 매출 ({ledger?.incomeCount ?? 0}건)</div>
            <div className="font-bold text-slate-900 mt-0.5"><Money amount={ledger?.ledgerIncome ?? 0} /></div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-500">원장 지출 ({ledger?.expenseCount ?? 0}건)</div>
            <div className="font-bold text-slate-900 mt-0.5"><Money amount={ledger?.ledgerExpense ?? 0} /></div>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <div className="text-xs text-emerald-700">실제 원장 순수익</div>
            <div className="font-bold text-emerald-700 mt-0.5"><Money amount={ledger?.netProfit ?? 0} /></div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-500">예상 순수익 (참고)</div>
            <div className="font-semibold text-slate-700 mt-0.5"><Money amount={estimatedPnl.netProfit} /></div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">확정·출석 수납 3상태:</span>
          <StatusBadge status={FEE_PAYMENT_STATE_META.ledger_paid.status} size="sm">
            {FEE_PAYMENT_STATE_META.ledger_paid.label} {feeCounts.ledger_paid}명
          </StatusBadge>
          <StatusBadge status={FEE_PAYMENT_STATE_META.manual_paid.status} size="sm">
            {FEE_PAYMENT_STATE_META.manual_paid.label} {feeCounts.manual_paid}명
          </StatusBadge>
          <StatusBadge status={FEE_PAYMENT_STATE_META.unpaid.status} size="sm">
            {FEE_PAYMENT_STATE_META.unpaid.label} {feeCounts.unpaid}명
          </StatusBadge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Sparkles className="w-4 h-4 text-amber-600" />
              공통 포인트 · 재참가 리워드 정책
            </div>
            <Button size="sm" variant="outline" onClick={() => setPointsModalOpen(true)}>
              설정
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={pointsPolicy.enabled ? 'success' : 'neutral'} size="sm">
              {pointsPolicy.enabled ? '사용 활성' : '비활성'}
            </StatusBadge>
            <StatusBadge status={pointsPolicy.earnEnabled ? 'info' : 'neutral'} size="sm">
              적립률 {pointsPolicy.earnRatePercent}%
            </StatusBadge>
          </div>
          <div className="text-xs text-slate-500">
            예: 참가비 <Money amount={event.price} /> 결제 시 {samplePoints.toLocaleString('ko-KR')}P 적립 (1P=1원, 소매·로테이션 공통 정책)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <MessageSquareHeart className="w-4 h-4 text-rose-600" />
              행사 후 만족도(NPS) 설문
            </div>
            {!event.nps_campaign_id && (
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void handleLinkNps()}>
                설문 생성·연결
              </Button>
            )}
          </div>
          {!event.nps_campaign_id ? (
            <div className="text-xs text-slate-500">
              연결된 설문 캠페인이 없습니다. 생성 시 진행자·라운지·매칭 만족도 응답을 자동 집계합니다.
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status="success" size="sm">연결됨</StatusBadge>
              <span className="text-slate-700 tabular-nums">
                응답 {npsSummary?.totalResponses ?? 0}건 · NPS {npsSummary?.npsScore ?? 0}점
                (추천 {npsSummary?.promoterCount ?? 0} / 비추천 {npsSummary?.detractorCount ?? 0})
              </span>
            </div>
          )}
        </div>
      </div>

      <FormModal
        isOpen={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title="회차 지출 원장 등록"
        submitLabel="지출 기록"
        isSubmitting={busy}
        onSubmit={(e) => {
          e.preventDefault();
          void handleRecordExpense();
        }}
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">지출 구분</label>
            <Select
              value={expKind}
              onChange={(e) => {
                const k = e.target.value as 'venue_rental' | 'snack' | 'other';
                setExpKind(k);
                if (k === 'venue_rental' && venue) setExpAmount(String(venue.rental_fee));
                if (k === 'snack' && venue) {
                  setExpAmount(String(venue.snack_cost_per_person * Math.max(1, confirmedApps.length)));
                }
              }}
            >
              <option value="venue_rental">제휴 라운지 대관료</option>
              <option value="snack">행사 다과·음료비</option>
              <option value="other">기타 운영 지출</option>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">금액 (원)</label>
            <Input type="number" min={1} value={expAmount} onChange={(e) => setExpAmount(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">결제 수단</label>
            <Select value={expMethod} onChange={(e) => setExpMethod(e.target.value as 'transfer' | 'card' | 'cash')}>
              <option value="transfer">계좌이체</option>
              <option value="card">카드</option>
              <option value="cash">현금</option>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">적요/메모</label>
            <Input value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="예: 강남 라운지 12기 대관료" />
          </div>
        </div>
      </FormModal>

      <FormModal
        isOpen={pointsModalOpen}
        onClose={() => setPointsModalOpen(false)}
        title="공통 포인트 · 리워드 정책 설정"
        submitLabel="정책 저장"
        isSubmitting={busy}
        onSubmit={(e) => {
          e.preventDefault();
          void handleSavePoints();
        }}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-700">포인트 사용 활성화</span>
            <ToggleSwitch
              enabled={draftPoints.enabled}
              ariaLabel="포인트 사용 활성화"
              onChange={(checked) =>
                setDraftPoints((prev) => ({
                  ...prev,
                  enabled: checked,
                  earnEnabled: checked ? prev.earnEnabled : false,
                }))
              }
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-700">포인트 적립 활성화</span>
            <ToggleSwitch
              enabled={draftPoints.earnEnabled}
              ariaLabel="포인트 적립 활성화"
              disabled={!draftPoints.enabled}
              onChange={(checked) => setDraftPoints((prev) => ({ ...prev, earnEnabled: checked }))}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              기본 적립률 (%, 소수 첫째 자리까지)
            </label>
            <Input
              type="number"
              step="0.1"
              min={0}
              max={100}
              value={String(draftPoints.earnRatePercent)}
              onChange={(e) =>
                setDraftPoints((prev) => ({
                  ...prev,
                  earnRatePercent: Number(e.target.value),
                }))
              }
            />
          </div>
        </div>
      </FormModal>
    </div>
  );
}
