import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, QrCode, RefreshCw, Trash2 } from 'lucide-react';
import { Modal } from '@/shared/components/ui/Modal';
import { FormModal } from '@/shared/components/ui/FormModal';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Textarea } from '@/shared/components/ui/Textarea';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { useClipboard } from '@/shared/hooks/useClipboard';
import { formatIsoDateLocal, formatLocalDateTimeDisplay } from '@/shared/utils/localDate';
import {
  issueEntryPassTicket,
  processTicketScan,
  renderEntryPassSvgDataUri,
} from '@/capabilities/entry_pass_ticket/domain/entryPassTicketEngine';
import {
  buildDatingNoticeText,
  DATING_NOTICE_TEMPLATES,
  type DatingNoticeTemplateId,
} from '../domain/datingNoticeTemplates';
import type {
  DatingApplicationWithCustomer,
  DatingEventRow,
  DatingOrgSettings,
  DatingVenueRow,
  DatingWaitlistCandidate,
  ExpiredVerifyDocRow,
} from '../services/rotationDatingService';

export function VerifyDocReviewModal(props: {
  isOpen: boolean;
  app: DatingApplicationWithCustomer | null;
  onClose: () => void;
  onOpenSignedUrl: (path: string) => void;
  onSaveVerification: (customerId: string, status: 'pending' | 'verified' | 'rejected', note: string) => Promise<void>;
  onPurgeDoc: (customerId: string, path: string) => Promise<void>;
  isSubmitting: boolean;
}) {
  const { isOpen, app, onClose, onOpenSignedUrl, onSaveVerification, onPurgeDoc, isSubmitting } = props;
  const c = app?.customer;
  const [status, setStatus] = useState<'pending' | 'verified' | 'rejected'>(
    c?.verify_status === 'verified' || c?.verify_status === 'rejected' ? c.verify_status : 'verified'
  );
  const [note, setNote] = useState(c?.verify_note ?? '');

  if (!app || !c) return null;

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={`증빙 서류 심사 — ${c.name}`}
      submitLabel="심사 결과 저장"
      isSubmitting={isSubmitting}
      onSubmit={(e) => {
        e.preventDefault();
        void onSaveVerification(c.id, status, note);
      }}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs text-slate-600">
            직장/직업: {c.company_name ?? '-'} / {c.job_title ?? '-'}
          </div>
          {c.verify_doc_url ? (
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => onOpenSignedUrl(c.verify_doc_url!)}>
                <ExternalLink className="w-3.5 h-3.5 mr-1" /> 서류 열람
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={isSubmitting}
                onClick={() => void onPurgeDoc(c.id, c.verify_doc_url!)}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" /> 즉시 파기
              </Button>
            </div>
          ) : (
            <StatusBadge status="neutral" size="sm">첨부 서류 없음/파기됨</StatusBadge>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">심사 상태</label>
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value as 'pending' | 'verified' | 'rejected')}
          >
            <option value="verified">승인 (인증 완료)</option>
            <option value="rejected">반려 (보완 요청)</option>
            <option value="pending">심사 대기</option>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">심사 메모 / 반려 사유</label>
          <Textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="예: 재직증명서 확인 완료 / 발급일 3개월 초과로 재제출 요청"
          />
        </div>
      </div>
    </FormModal>
  );
}

export function CancelAndWaitlistModal(props: {
  isOpen: boolean;
  app: DatingApplicationWithCustomer | null;
  waitlistCandidate: DatingWaitlistCandidate | null;
  onClose: () => void;
  onConfirmCancel: (appId: string, refundStatus: 'none' | 'pending' | 'refunded' | 'forfeited', reason: string) => Promise<void>;
  onApproveWaitlist: (candidateAppId: string) => Promise<void>;
  isSubmitting: boolean;
}) {
  const { isOpen, app, waitlistCandidate, onClose, onConfirmCancel, onApproveWaitlist, isSubmitting } = props;
  const [refundStatus, setRefundStatus] = useState<'none' | 'pending' | 'refunded' | 'forfeited'>('pending');
  const [reason, setReason] = useState('');

  if (!app) return null;

  if (waitlistCandidate) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="취소 완료 · 대기자 승격 추천">
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            취소 처리가 완료되었습니다. 동성 대기열 1순위 참가자를 바로 승인할 수 있습니다.
          </p>
          <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                {waitlistCandidate.customer_name} ({waitlistCandidate.gender === 'M' ? '남' : '여'})
              </div>
              <div className="text-xs text-slate-500">
                대기 등록: {formatLocalDateTimeDisplay(waitlistCandidate.created_at)}
              </div>
            </div>
            <Button
              size="sm"
              variant="primary"
              disabled={isSubmitting}
              onClick={() => void onApproveWaitlist(waitlistCandidate.id)}
            >
              즉시 승인
            </Button>
          </div>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={onClose}>닫기</Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={`신청 취소 · 환불 처리 — ${app.customer?.name ?? '참가자'}`}
      submitLabel="취소 확정"
      isSubmitting={isSubmitting}
      onSubmit={(e) => {
        e.preventDefault();
        void onConfirmCancel(app.id, refundStatus, reason);
      }}
    >
      <div className="space-y-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">환불/위약금 상태</label>
          <Select
            value={refundStatus}
            onChange={(e) => setRefundStatus(e.target.value as 'none' | 'pending' | 'refunded' | 'forfeited')}
          >
            <option value="pending">환불 대기</option>
            <option value="refunded">환불 완료</option>
            <option value="forfeited">위약금 귀속(환불 불가)</option>
            <option value="none">해당 없음 (미입금)</option>
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">취소 사유</label>
          <Textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="예: 개인 일정 변경으로 당일 취소 요청"
          />
        </div>
      </div>
    </FormModal>
  );
}

export function EntryPassQrModal(props: {
  isOpen: boolean;
  app: DatingApplicationWithCustomer | null;
  event: DatingEventRow | null;
  onClose: () => void;
  onCheckIn: (appId: string) => Promise<void>;
  isSubmitting: boolean;
}) {
  const { isOpen, app, event, onClose, onCheckIn, isSubmitting } = props;

  const ticket = useMemo(() => {
    if (!app || !event) return null;
    const seatDigits = Number((app.seat_code ?? '').replace(/[^0-9]/g, '')) || 1;
    const eventDateObj = new Date(event.event_date);
    const localValidDate = Number.isNaN(eventDateObj.getTime())
      ? event.event_date.slice(0, 10)
      : formatIsoDateLocal(eventDateObj);
    const base = issueEntryPassTicket({
      id: app.id,
      organizationId: app.organization_id,
      sequence: seatDigits,
      customerName: `${app.customer?.name ?? '참가자'}${app.seat_code ? ` (${app.seat_code})` : ''}`,
      customerPhone: app.customer?.phone,
      ticketType: 'standard',
      validDate: localValidDate,
      price: Number(event.price ?? 0),
    });
    if (app.status === 'checked_in') {
      return { ...base, status: 'checked_in' as const, checkedInAt: app.created_at };
    }
    return base;
  }, [app, event]);

  const svgDataUrl = useMemo(() => {
    if (!ticket) return '';
    return renderEntryPassSvgDataUri(ticket);
  }, [ticket]);

  const scanPreview = useMemo(() => {
    if (!ticket || !event) return null;
    return processTicketScan(ticket, ticket.validDate, 'check_in');
  }, [ticket, event]);

  if (!app || !event || !ticket) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`모바일 QR 티켓 검표 — ${app.seat_code ?? '-'}`}>
      <div className="space-y-4">
        <div className="flex justify-center bg-slate-50 rounded-xl p-3 border border-slate-200">
          <img
            src={svgDataUrl}
            alt="모바일 입장 패스 QR 티켓"
            width={240}
            height={312}
            className="w-60 h-auto rounded-lg"
          />
        </div>
        {scanPreview && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-xs text-slate-700">{scanPreview.message}</div>
            <StatusBadge status={scanPreview.allowed ? 'success' : 'warning'} size="sm">
              {scanPreview.allowed ? '입장 가능' : scanPreview.result === 'already_used' ? '중복 차단' : '확인 필요'}
            </StatusBadge>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>닫기</Button>
          <Button
            variant="primary"
            disabled={isSubmitting || !scanPreview?.allowed}
            onClick={() => void onCheckIn(app.id)}
          >
            <QrCode className="w-4 h-4 mr-1" />
            {app.status === 'checked_in' ? '이미 체크인 완료' : '현장 체크인 처리'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function DatingNoticeCopyModal(props: {
  isOpen: boolean;
  app: DatingApplicationWithCustomer | null;
  event: DatingEventRow | null;
  venue: DatingVenueRow | null;
  publicCode?: string | null;
  isRotatingToken?: boolean;
  onRotateToken?: (appId: string) => Promise<void>;
  onClose: () => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}) {
  const { isOpen, app, event, venue, publicCode, isRotatingToken = false, onRotateToken, onClose, onToast } = props;
  const defaultTemplate: DatingNoticeTemplateId =
    app?.status === 'confirmed' || app?.status === 'checked_in' ? 'confirmed_seat' : 'approved_payment';
  const [templateId, setTemplateId] = useState<DatingNoticeTemplateId>(defaultTemplate);
  const { copied, copy } = useClipboard({
    onSuccess: () => onToast('안내문이 클립보드에 복사되었습니다.', 'success'),
    onError: () => onToast('복사에 실패했습니다.', 'error'),
  });

  if (!app || !event) return null;

  const cleanCode = (publicCode || '').trim().toUpperCase();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const participantUrl =
    cleanCode && app.access_token
      ? `${origin}/c/${cleanCode}/dating?token=${encodeURIComponent(app.access_token)}`
      : null;

  const rendered = buildDatingNoticeText(templateId, {
    venueName: venue?.name ?? '모아 파티',
    venueAddress: venue?.address,
    eventTitle: event.title,
    eventDate: event.event_date,
    participantName: app.customer?.name ?? '참가자',
    price: event.price,
    bankInfo: event.bank_info,
    seatCode: app.seat_code,
    revealAt: event.reveal_at,
    participantUrl,
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`0원 안내문 복사 — ${app.customer?.name ?? '참가자'}`}>
      <div className="space-y-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">안내문 템플릿</label>
          <Select
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value as DatingNoticeTemplateId)}
          >
            {(Object.keys(DATING_NOTICE_TEMPLATES) as DatingNoticeTemplateId[]).map((id) => (
              <option key={id} value={id}>{DATING_NOTICE_TEMPLATES[id].label}</option>
            ))}
          </Select>
        </div>
        <Textarea rows={9} value={rendered} readOnly />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {onRotateToken && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isRotatingToken}
                onClick={() => void onRotateToken(app.id)}
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1" />
                {isRotatingToken ? '재발급 중...' : '링크 재발급(기존 무효화)'}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>닫기</Button>
            <Button variant="primary" onClick={() => void copy(rendered)}>
              {copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
              {copied ? '복사됨' : '클립보드 복사'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function DatingOrgSettingsModal(props: {
  isOpen: boolean;
  settings: DatingOrgSettings;
  expiredDocs: ExpiredVerifyDocRow[];
  onClose: () => void;
  onSave: (next: DatingOrgSettings) => Promise<void>;
  onCheckExpiredDocs: (retentionDays: number) => Promise<void>;
  onRunPurgeBatch: (retentionDays: number) => Promise<void>;
  isSubmitting: boolean;
}) {
  const { isOpen, settings, expiredDocs, onClose, onSave, onCheckExpiredDocs, onRunPurgeBatch, isSubmitting } = props;
  const [noshowThreshold, setNoshowThreshold] = useState(String(settings.noshowThreshold));
  const [retentionDays, setRetentionDays] = useState(String(settings.docRetentionDays));

  const parsedRetention = Math.min(365, Math.max(7, Number(retentionDays) || 30));

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title="로테이션 소개팅 운영 정책 설정"
      submitLabel="설정 저장"
      isSubmitting={isSubmitting}
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({
          noshowThreshold: Math.min(10, Math.max(1, Number(noshowThreshold) || 2)),
          docRetentionDays: parsedRetention,
        });
      }}
    >
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            노쇼 자동 블랙리스트 임계치 (기본 2회, 1~10회)
          </label>
          <Input
            type="number"
            min={1}
            max={10}
            value={noshowThreshold}
            onChange={(e) => setNoshowThreshold(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            증빙 서류 자동 파기 보존 기간 (기본 30일, 7~365일)
          </label>
          <Input
            type="number"
            min={7}
            max={365}
            value={retentionDays}
            onChange={(e) => setRetentionDays(e.target.value)}
          />
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">
              만료 증빙 서류 배치 점검 ({expiredDocs.length}건)
            </span>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" disabled={isSubmitting} onClick={() => void onCheckExpiredDocs(parsedRetention)}>
                대상 조회
              </Button>
              {expiredDocs.length > 0 && (
                <Button type="button" size="sm" variant="danger" disabled={isSubmitting} onClick={() => void onRunPurgeBatch(parsedRetention)}>
                  일괄 파기
                </Button>
              )}
            </div>
          </div>
          {expiredDocs.length > 0 && (
            <div className="text-xs text-slate-600">
              {expiredDocs.slice(0, 5).map((d) => d.customer_name).join(', ')}
              {expiredDocs.length > 5 ? ` 외 ${expiredDocs.length - 5}명` : ''}
            </div>
          )}
        </div>
      </div>
    </FormModal>
  );
}
