import { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Copy,
  FileText,
  QrCode,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Input } from '@/shared/components/ui/Input';
import { SearchField } from '@/shared/components/ui/SearchField';
import { Select } from '@/shared/components/ui/Select';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import {
  FEE_PAYMENT_STATE_META,
  resolveFeePaymentState,
} from '@/shared/billing/feePaymentState';
import {
  evaluateAccessAttempt,
  type BlacklistRecord,
} from '@/capabilities/customer_blacklist_guard/domain/blacklistGuardEngine';
import type {
  DatingApplicationWithCustomer,
  DatingOrgSettings,
} from '../services/rotationDatingService';
import { DATING_STATUS_BADGE_MAP } from './DatingEventsTab';

interface DatingApplicationsTabProps {
  eventApps: DatingApplicationWithCustomer[];
  blacklistRecords: BlacklistRecord[];
  orgSettings: DatingOrgSettings;
  busyId: string | null;
  onAppAction: (appId: string, action: 'approve' | 'confirm' | 'reject' | 'check_in') => Promise<void>;
  onNoShowOrBlacklist: (customerId: string, action: 'noshow' | 'blacklist' | 'unblacklist') => Promise<void>;
  onOpenVerify: (app: DatingApplicationWithCustomer) => void;
  onOpenNotice: (app: DatingApplicationWithCustomer) => void;
  onOpenConfirm: (app: DatingApplicationWithCustomer) => void;
  onOpenQr: (app: DatingApplicationWithCustomer) => void;
  onOpenCancel: (app: DatingApplicationWithCustomer) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export function DatingApplicationsTab({
  eventApps,
  blacklistRecords,
  orgSettings,
  busyId,
  onAppAction,
  onNoShowOrBlacklist,
  onOpenVerify,
  onOpenNotice,
  onOpenConfirm,
  onOpenQr,
  onOpenCancel,
  onToast,
}: DatingApplicationsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [quickSeatCode, setQuickSeatCode] = useState('');

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return eventApps.filter((app) => {
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (!q) return true;
      const c = app.customer;
      const hay = [
        c?.name,
        c?.phone,
        c?.company_name,
        c?.job_title,
        app.seat_code,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [eventApps, searchQuery, statusFilter]);

  const handleQuickSeatCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = quickSeatCode.trim().toUpperCase();
    if (!code) return;
    const match = eventApps.find((a) => (a.seat_code ?? '').toUpperCase() === code);
    if (!match) {
      onToast(`좌석 코드 '${code}'에 해당하는 참가자를 찾을 수 없습니다.`, 'warning');
      return;
    }
    setQuickSeatCode('');
    await onAppAction(match.id, 'check_in');
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col md:flex-row md:items-center gap-2">
        <div className="flex-1 min-w-0">
          <SearchField
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="이름, 연락처, 직장명, 좌석코드 검색"
          />
        </div>
        <Select
          selectSize="sm"
          className="md:w-40"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="상태 필터"
        >
          <option value="all">전체 상태 ({eventApps.length})</option>
          <option value="pending">서류 심사중</option>
          <option value="approved">승인(입금대기)</option>
          <option value="waitlist">성비 대기열</option>
          <option value="confirmed">입금·좌석확정</option>
          <option value="checked_in">현장 출석</option>
          <option value="rejected">반려</option>
          <option value="cancelled">취소</option>
        </Select>
        <form onSubmit={(e) => void handleQuickSeatCheckIn(e)} className="flex items-center gap-1.5">
          <Input
            value={quickSeatCode}
            onChange={(e) => setQuickSeatCode(e.target.value)}
            placeholder="빠른 체크인 (예: M-01)"
            className="w-40"
          />
          <Button type="submit" size="sm" variant="primary" disabled={!quickSeatCode.trim() || Boolean(busyId)}>
            <QrCode className="w-3.5 h-3.5 mr-1" /> 출석
          </Button>
        </form>
      </div>

      {filteredApps.length === 0 ? (
        <EmptyState
          icon={<Users className="w-8 h-8" />}
          title={eventApps.length === 0 ? '참가 신청 내역이 없습니다' : '조건에 맞는 참가자가 없습니다'}
          description={
            eventApps.length === 0
              ? '공개 신청 링크·QR을 공유하면 신청자가 여기에 표시됩니다.'
              : '검색어 또는 상태 필터를 변경해 보세요.'
          }
        />
      ) : (
        <div className="space-y-2">
          {filteredApps.map((app) => {
            const badge = DATING_STATUS_BADGE_MAP[app.status] ?? {
              label: app.status,
              tone: 'neutral' as const,
            };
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
                    {app.seat_code && (
                      <StatusBadge status="neutral" size="sm">{app.seat_code}</StatusBadge>
                    )}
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
                    <Button size="sm" variant="outline" onClick={() => onOpenVerify(app)}>
                      <FileText className="w-3.5 h-3.5 mr-1" /> 서류 심사
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => onOpenNotice(app)}>
                    <Copy className="w-3.5 h-3.5 mr-1" /> 안내문
                  </Button>
                  {app.status === 'pending' && (
                    <>
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={busyId === app.id}
                        onClick={() => void onAppAction(app.id, 'approve')}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> 승인
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busyId === app.id}
                        onClick={() => void onAppAction(app.id, 'reject')}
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
                      onClick={() => onOpenConfirm(app)}
                    >
                      입금·확정
                    </Button>
                  )}
                  {(app.status === 'confirmed' || app.status === 'checked_in') && !app.ledger_income_id && (
                    <Button size="sm" variant="outline" onClick={() => onOpenConfirm(app)}>
                      원장 기록
                    </Button>
                  )}
                  {(app.status === 'confirmed' || app.status === 'checked_in') && (
                    <Button size="sm" variant="secondary" onClick={() => onOpenQr(app)}>
                      <QrCode className="w-3.5 h-3.5 mr-1" /> QR 체크인
                    </Button>
                  )}
                  {c && app.status !== 'cancelled' && app.status !== 'rejected' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === c.id}
                      onClick={() => void onNoShowOrBlacklist(c.id, 'noshow')}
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
                        void onNoShowOrBlacklist(c.id, c.is_blacklisted ? 'unblacklist' : 'blacklist')
                      }
                    >
                      <Ban className="w-3.5 h-3.5 mr-1" />
                      {c.is_blacklisted ? '차단 해제' : '차단'}
                    </Button>
                  )}
                  {app.status !== 'cancelled' && app.status !== 'rejected' && (
                    <Button size="sm" variant="danger" onClick={() => onOpenCancel(app)}>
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
  );
}
