import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  FileCheck2,
  Heart,
  HeartHandshake,
  MapPin,
  MessageSquareHeart,
  NotebookPen,
  QrCode,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import {
  issueEntryPassTicket,
  renderEntryPassSvgDataUri,
} from '@/capabilities/entry_pass_ticket/domain/entryPassTicketEngine';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Textarea } from '@/shared/components/ui/Textarea';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { Money } from '@/shared/components/ui/Money';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { useAsyncLock } from '@/shared/hooks/useAsyncLock';
import { useClipboard } from '@/shared/hooks/useClipboard';
import { userFacingErrorMessage } from '@/shared/errors/userFacingError';
import {
  formatIsoDateLocal,
  formatLocalDateTimeDisplay,
  formatRemainingCountdown,
} from '@/shared/utils/localDate';
import {
  DATING_VERIFY_DOC_ACCEPT,
  fetchDatingLiveStatePublic,
  fetchDatingMatchResultsPublic,
  fetchDatingParticipantBoard,
  getDatingLiveChannelName,
  saveDatingParticipantMemo,
  submitDatingNpsResponse,
  submitDatingParticipantVotes,
  uploadDatingVerifyDoc,
  validateDatingVerifyDocFile,
  type DatingLiveStatePayload,
  type DatingMatchResultsPublic,
  type DatingParticipantBoard,
} from '../services/publicDatingService';

interface PublicDatingParticipantBoardProps {
  accessToken: string;
  orgName: string;
  onBackToList: () => void;
  initialUploadWarning?: boolean;
}

const APP_STATUS_LABEL: Record<string, { label: string; status: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }> = {
  pending: { label: '서류 심사중', status: 'warning' },
  approved: { label: '승인 (입금 대기)', status: 'info' },
  waitlist: { label: '성비 대기열', status: 'neutral' },
  confirmed: { label: '참가 확정', status: 'success' },
  checked_in: { label: '현장 출석 완료', status: 'success' },
  rejected: { label: '반려', status: 'danger' },
  cancelled: { label: '취소됨', status: 'danger' },
};

const formatCountdown = (targetIso: string | null, nowMs: number) =>
  formatRemainingCountdown(targetIso, nowMs);

export function PublicDatingParticipantBoard({
  accessToken,
  orgName,
  onBackToList,
  initialUploadWarning = false,
}: PublicDatingParticipantBoardProps) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'success' | 'error' | 'info' } | null>(
    initialUploadWarning
      ? {
          text: '신청은 정상 접수되었으나 서류 업로드에 실패했습니다. 아래에서 다시 업로드해 주세요.',
          tone: 'error',
        }
      : null
  );
  const [board, setBoard] = useState<DatingParticipantBoard | null>(null);
  const [matches, setMatches] = useState<DatingMatchResultsPublic | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { isLocked: saving, runWithLock: runSaveLock } = useAsyncLock();
  const [pendingVerifyFile, setPendingVerifyFile] = useState<File | null>(null);
  const { isLocked: uploadingDoc, runWithLock: runUploadLock } = useAsyncLock();
  const [showQrPass, setShowQrPass] = useState(true);

  // Memo form state
  const [memoTargetId, setMemoTargetId] = useState('');
  const [memoRating, setMemoRating] = useState('5');
  const [memoNote, setMemoNote] = useState('');

  // 1~3 choice voting state + optional match message per rank
  const [voteRank1, setVoteRank1] = useState('');
  const [voteRank2, setVoteRank2] = useState('');
  const [voteRank3, setVoteRank3] = useState('');
  const [voteMsg1, setVoteMsg1] = useState('');
  const [voteMsg2, setVoteMsg2] = useState('');
  const [voteMsg3, setVoteMsg3] = useState('');

  // 10-second NPS survey state
  const [npsScore, setNpsScore] = useState<number>(9);
  const [mcRating, setMcRating] = useState('5');
  const [venueRating, setVenueRating] = useState('5');
  const [matchingRating, setMatchingRating] = useState('5');
  const [npsFeedback, setNpsFeedback] = useState('');
  const [submittingNps, setSubmittingNps] = useState(false);

  const { copied, copy } = useClipboard({
    onSuccess: () => setFeedback({ text: '클립보드에 복사되었습니다.', tone: 'success' }),
  });

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [bRes, mRes] = await Promise.all([
        fetchDatingParticipantBoard(accessToken),
        fetchDatingMatchResultsPublic(accessToken),
      ]);
      if (!bRes.success || !bRes.board) {
        setErrorMsg(
          bRes.error === 'TOKEN_EXPIRED'
            ? '보존 기간이 지나 만료된 참가 링크입니다. 운영자에게 문의해 주세요.'
            : '유효하지 않거나 만료된 참가 링크입니다.'
        );
        setBoard(null);
        return;
      }
      setBoard(bRes.board);
      if (mRes.success && mRes.data) {
        setMatches(mRes.data);
      }
      if (bRes.board.application.status === 'checked_in') {
        setShowQrPass(false);
      }

      const defaultPartner = bRes.board.current_assignment?.partner_app_id;
      if (defaultPartner) {
        setMemoTargetId((prev) => prev || defaultPartner);
      }

      const existingVotes = bRes.board.my_votes;
      const v1 = existingVotes.find((v) => v.rank === 1);
      const v2 = existingVotes.find((v) => v.rank === 2);
      const v3 = existingVotes.find((v) => v.rank === 3);
      setVoteRank1(v1?.target_app_id ?? '');
      setVoteRank2(v2?.target_app_id ?? '');
      setVoteRank3(v3?.target_app_id ?? '');
      setVoteMsg1(v1?.message ?? '');
      setVoteMsg2(v2?.message ?? '');
      setVoteMsg3(v3?.message ?? '');
    } catch (err) {
      setErrorMsg(userFacingErrorMessage(err, '참가 정보를 불러오지 못했습니다.'));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  // Auto-load existing memo when switching target or refreshing memos
  useEffect(() => {
    if (!memoTargetId || !board) return;
    const existing = board.memos.find((m) => m.target_app_id === memoTargetId);
    setMemoRating(existing?.rating ? String(existing.rating) : '5');
    setMemoNote(existing?.note ?? '');
  }, [memoTargetId, board?.memos]);

  // Subscribe to Realtime broadcast channel for instant round/timer transitions
  // + lightweight 30s RPC polling fallback from the minimal live state projection
  const eventId = board?.event.id;
  useEffect(() => {
    if (!eventId) return;

    const applyLivePatch = (patch: DatingLiveStatePayload) => {
      setBoard((prev) =>
        prev
          ? {
              ...prev,
              event: {
                ...prev.event,
                status: patch.status ?? prev.event.status,
                current_round: patch.current_round ?? prev.event.current_round,
                round_ends_at:
                  patch.round_ends_at !== undefined ? patch.round_ends_at : prev.event.round_ends_at,
              },
            }
          : prev
      );
      setNowMs(Date.now());
    };

    const channel = supabase
      .channel(getDatingLiveChannelName(eventId))
      .on('broadcast', { event: 'live_state' }, () => {
        // Never trust public broadcast payloads directly; treat as wake-up signal and verify via DB RPC.
        void fetchDatingLiveStatePublic(accessToken).then((state) => {
          if (state) applyLivePatch(state);
        });
        void fetchDatingParticipantBoard(accessToken).then((res) => {
          if (res.success && res.board) setBoard(res.board);
        });
      })
      .subscribe();

    const poll = setInterval(() => {
      void fetchDatingLiveStatePublic(accessToken).then((state) => {
        if (state) applyLivePatch(state);
      });
    }, 30_000);

    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [eventId, accessToken]);

  // 1-second local countdown tick
  useEffect(() => {
    const needsTick =
      Boolean(board?.event.round_ends_at && board?.event.status === 'ongoing') ||
      Boolean(matches && !matches.revealed);
    if (!needsTick) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [board?.event.round_ends_at, board?.event.status, matches]);

  const roundCountdown = useMemo(
    () => (board?.event.status === 'ongoing' ? formatCountdown(board.event.round_ends_at, nowMs) : null),
    [board?.event.status, board?.event.round_ends_at, nowMs]
  );

  const revealCountdown = useMemo(
    () => (matches && !matches.revealed ? formatCountdown(matches.reveal_at, nowMs) : null),
    [matches, nowMs]
  );

  const qrTicketDataUri = useMemo(() => {
    if (!board) return null;
    const st = board.application.status;
    if (st !== 'confirmed' && st !== 'checked_in') return null;
    const seqDigits = Number((board.application.seat_code ?? '').replace(/\D+/g, '')) || 1;
    const eventDateObj = new Date(board.event.event_date);
    const localValidDate = Number.isNaN(eventDateObj.getTime())
      ? board.event.event_date.slice(0, 10)
      : formatIsoDateLocal(eventDateObj);
    const ticket = issueEntryPassTicket({
      id: board.application.id,
      organizationId: board.event.id,
      sequence: seqDigits,
      customerName: board.application.name
        ? `${board.application.name}${board.application.seat_code ? ` (${board.application.seat_code})` : ''}`
        : board.application.seat_code ?? '참가자',
      ticketType: 'standard',
      validDate: localValidDate,
      price: board.event.price,
    });
    return {
      ticketNumber: ticket.ticketNumber,
      src: renderEntryPassSvgDataUri(ticket),
    };
  }, [board]);

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleSaveMemo = async () => {
    if (!memoTargetId) return;
    await runSaveLock(async () => {
      try {
        const ok = await saveDatingParticipantMemo(accessToken, memoTargetId, Number(memoRating) || null, memoNote);
        if (ok) {
          setFeedback({ text: '개인 메모가 저장되었습니다. (본인만 열람 가능)', tone: 'success' });
          await loadBoard();
        } else {
          setFeedback({ text: '메모 저장에 실패했습니다.', tone: 'error' });
        }
      } catch (err) {
        setFeedback({ text: userFacingErrorMessage(err, '메모 저장 중 오류가 발생했습니다.'), tone: 'error' });
      }
    });
  };

  const handleSubmitVotes = async () => {
    const picks = [
      voteRank1 ? { target_app_id: voteRank1, rank: 1, message: voteMsg1 } : null,
      voteRank2 ? { target_app_id: voteRank2, rank: 2, message: voteMsg2 } : null,
      voteRank3 ? { target_app_id: voteRank3, rank: 3, message: voteMsg3 } : null,
    ].filter((v): v is { target_app_id: string; rank: number; message: string } => Boolean(v));

    const uniqueTargets = new Set(picks.map((p) => p.target_app_id));
    if (uniqueTargets.size !== picks.length) {
      setFeedback({ text: '1~3지망에 같은 분을 중복 선택할 수 없습니다.', tone: 'error' });
      return;
    }

    await runSaveLock(async () => {
      try {
        const res = await submitDatingParticipantVotes(accessToken, picks);
        if (!res.success) {
          setFeedback({
            text:
              res.error === 'VOTING_CLOSED'
                ? '아직 투표 시간이 아니거나 종료되었습니다.'
                : res.error === 'TOKEN_EXPIRED'
                  ? '만료된 참가 링크입니다. 운영자에게 링크 재발급을 요청해 주세요.'
                  : res.error === 'DUPLICATE_SELECTION'
                    ? '1~3지망에 중복된 대상 또는 순위가 있습니다.'
                    : res.error === 'NOT_CONFIRMED'
                      ? '확정된 참가자만 투표할 수 있습니다.'
                      : '투표 제출에 실패했습니다. 기존 선택은 그대로 유지됩니다.',
            tone: 'error',
          });
          return;
        }
        setFeedback({ text: '지망 투표가 정상 제출되었습니다! 공개 시각을 기다려 주세요.', tone: 'success' });
        await loadBoard();
      } catch (err) {
        setFeedback({ text: userFacingErrorMessage(err, '투표 제출 중 오류가 발생했습니다.'), tone: 'error' });
      }
    });
  };

  const handleSubmitNps = async () => {
    if (submittingNps) return;
    setSubmittingNps(true);
    try {
      const res = await submitDatingNpsResponse({
        accessToken,
        npsScore,
        mcRating: Number(mcRating) || null,
        venueRating: Number(venueRating) || null,
        matchingRating: Number(matchingRating) || null,
        feedbackText: npsFeedback,
      });
      if (!res.success) {
        setFeedback({
          text:
            res.error === 'ALREADY_SUBMITTED'
              ? '이미 만족도 설문을 제출해 주셨습니다.'
              : res.error === 'EVENT_NOT_FINISHED'
                ? '투표 또는 종료 단계에서만 설문 참여가 가능합니다.'
                : '설문 제출에 실패했습니다. 잠시 후 다시 시도해 주세요.',
          tone: 'error',
        });
        return;
      }
      setFeedback({ text: '소중한 후기 감사합니다! 다음 회차 운영에 반영하겠습니다.', tone: 'success' });
      setNpsFeedback('');
      await loadBoard();
    } catch (err) {
      setFeedback({ text: userFacingErrorMessage(err, '설문 제출 중 오류가 발생했습니다.'), tone: 'error' });
    } finally {
      setSubmittingNps(false);
    }
  };

  const handleUploadVerifyDoc = async () => {
    if (!pendingVerifyFile) return;
    const validationErr = validateDatingVerifyDocFile(pendingVerifyFile);
    if (validationErr) {
      setFeedback({ text: validationErr, tone: 'error' });
      return;
    }
    await runUploadLock(async () => {
      try {
        await uploadDatingVerifyDoc(accessToken, pendingVerifyFile);
        setPendingVerifyFile(null);
        setFeedback({ text: '증빙 서류가 안전하게 제출되었습니다. 운영자 심사를 기다려 주세요.', tone: 'success' });
        await loadBoard();
      } catch (err) {
        setFeedback({ text: userFacingErrorMessage(err, '서류 업로드에 실패했습니다. 다시 시도해 주세요.'), tone: 'error' });
      }
    });
  };

  if (loading) {
    return (
      <div className="max-w-lg mx-auto p-4 py-8">
        <PageListSkeleton rows={4} />
      </div>
    );
  }

  if (errorMsg || !board) {
    return (
      <div className="max-w-lg mx-auto p-4 py-10 space-y-4">
        <AlertBanner variant="error" title="링크를 확인할 수 없습니다">
          {errorMsg ?? '토큰 오류'}
        </AlertBanner>
        <Button className="w-full min-h-[44px]" variant="secondary" onClick={onBackToList}>
          회차 목록으로 돌아가기
        </Button>
      </div>
    );
  }

  const stMeta = APP_STATUS_LABEL[board.application.status] ?? {
    label: board.application.status,
    status: 'neutral' as const,
  };
  const isConfirmed = board.application.status === 'confirmed' || board.application.status === 'checked_in';
  const canVote = isConfirmed && (board.event.status === 'voting' || board.event.status === 'ongoing');

  return (
    <div className="max-w-lg mx-auto p-4 pb-12 space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500">{orgName}</p>
            <h1 className="text-lg font-bold text-slate-900">{board.event.title}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              일시: {formatLocalDateTimeDisplay(board.event.event_date)}
            </p>
          </div>
          <StatusBadge status={stMeta.status}>{stMeta.label}</StatusBadge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {board.application.seat_code && (
            <StatusBadge status="success" size="sm">내 좌석 {board.application.seat_code}</StatusBadge>
          )}
          <StatusBadge status="info" size="sm">
            {board.event.current_round > 0 ? `${board.event.current_round}R 진행` : '시작 대기'}
          </StatusBadge>
          {roundCountdown && (
            <StatusBadge status={roundCountdown === '00:00' ? 'warning' : 'success'} size="sm">
              <Clock className="w-3 h-3" /> 남은 시간 {roundCountdown}
            </StatusBadge>
          )}
        </div>

        {board.event.venue_name && (
          <div className="text-xs text-slate-600 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>
              {board.event.venue_name}
              {board.event.venue_address ? ` · ${board.event.venue_address}` : ''}
            </span>
          </div>
        )}

        {board.application.status === 'approved' && board.event.bank_info && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 space-y-1.5">
            <div className="text-xs font-semibold text-sky-900">입금 안내 (승인 완료)</div>
            <div className="text-sm font-bold text-slate-900">
              참가비 <Money amount={board.event.price} />
            </div>
            <div className="text-xs text-slate-700 font-mono">{board.event.bank_info}</div>
            <Button
              size="sm"
              variant="outline"
              className="min-h-[44px] w-full mt-1"
              onClick={() => void copy(board.event.bank_info ?? '')}
            >
              {copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
              계좌번호 복사
            </Button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button size="sm" variant="outline" className="min-h-[44px]" onClick={() => void copy(currentUrl)}>
            <Copy className="w-4 h-4 mr-1" /> 내 링크 저장·복사
          </Button>
          <Button size="sm" variant="secondary" className="min-h-[44px]" onClick={() => void loadBoard()}>
            <RefreshCw className="w-4 h-4 mr-1" /> 새로고침
          </Button>
        </div>
      </div>

      {feedback && (
        <AlertBanner
          variant={feedback.tone === 'error' ? 'error' : feedback.tone === 'success' ? 'success' : 'info'}
        >
          {feedback.text}
        </AlertBanner>
      )}

      {['pending', 'waitlist', 'approved'].includes(board.application.status) && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <FileCheck2 className="w-4 h-4 text-slate-700" />
              <span>본인·직장 확인 서류</span>
            </div>
            <StatusBadge
              size="sm"
              status={
                board.application.verify_status === 'verified'
                  ? 'success'
                  : board.application.verify_status === 'rejected'
                    ? 'danger'
                    : board.application.has_verify_doc
                      ? 'info'
                      : 'warning'
              }
            >
              {board.application.verify_status === 'verified'
                ? '인증 완료'
                : board.application.verify_status === 'rejected'
                  ? '보완 요청'
                  : board.application.has_verify_doc
                    ? '제출됨 · 심사 대기'
                    : '미제출'}
            </StatusBadge>
          </div>
          {board.application.verify_note && (
            <p className="text-xs text-rose-700">심사 안내: {board.application.verify_note}</p>
          )}
          {board.application.verify_status !== 'verified' && (
            <>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                주민등록번호 뒷자리·사번 등 민감 정보는 <strong>가리고 올려주세요.</strong> 제출 서류는 행사 종료 후 자동 파기됩니다. (JPG/PNG/WebP/PDF, 최대 10MB)
              </p>
              <label className="flex items-center justify-center min-h-[44px] px-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-100">
                <input
                  type="file"
                  accept={DATING_VERIFY_DOC_ACCEPT}
                  className="sr-only"
                  onChange={(e) => {
                    const picked = e.target.files?.[0] ?? null;
                    if (!picked) {
                      setPendingVerifyFile(null);
                      return;
                    }
                    const err = validateDatingVerifyDocFile(picked);
                    if (err) {
                      setFeedback({ text: err, tone: 'error' });
                      setPendingVerifyFile(null);
                      e.target.value = '';
                      return;
                    }
                    setPendingVerifyFile(picked);
                  }}
                />
                <Upload className="w-3.5 h-3.5 mr-1.5" />
                {pendingVerifyFile ? `선택됨: ${pendingVerifyFile.name}` : board.application.has_verify_doc ? '서류 다시 선택하기' : '서류 파일 선택하기'}
              </label>
              {pendingVerifyFile && (
                <Button
                  className="w-full min-h-[44px]"
                  variant="primary"
                  disabled={uploadingDoc}
                  onClick={() => void handleUploadVerifyDoc()}
                >
                  {uploadingDoc ? '안전하게 업로드 중...' : '서류 제출하기'}
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {qrTicketDataUri && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <QrCode className="w-4 h-4 text-slate-700" />
              <span>내 입장 QR 티켓</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="min-h-[44px]"
              onClick={() => setShowQrPass((prev) => !prev)}
            >
              {showQrPass ? '접기' : '티켓 보기'}
            </Button>
          </div>
          {showQrPass && (
            <div className="flex flex-col items-center gap-2 pt-1">
              <img
                src={qrTicketDataUri.src}
                alt="내 입장 QR 티켓"
                className="w-full max-w-[260px] rounded-xl border border-slate-200"
              />
              <p className="text-[11px] text-slate-500 text-center tabular-nums">
                입장 시 운영자 데스크에 좌석 코드({board.application.seat_code ?? '배정 대기'}) 또는 티켓 번호({qrTicketDataUri.ticketNumber})를 제시해 주세요.
              </p>
            </div>
          )}
        </div>
      )}

      {isConfirmed && board.current_assignment && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
          <div className="text-sm font-semibold text-slate-900">현재 라운드 테이블 배정</div>
          {board.current_assignment.is_bye ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-sm text-slate-700">
              {board.current_assignment.round_no}라운드는 잠시 쉬어가는 <strong>휴식(Bye)</strong> 라운드입니다.
            </div>
          ) : (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-slate-900">
              <strong>{board.current_assignment.round_no}R · 테이블 {board.current_assignment.table_no}</strong>
              {board.current_assignment.partner_seat_code && (
                <span className="ml-2 text-rose-700 font-semibold">
                  상대 좌석: {board.current_assignment.partner_seat_code}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {isConfirmed && board.candidates.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <NotebookPen className="w-4 h-4 text-slate-700" />
            <span>개인 대화 메모 (본인만 확인 가능)</span>
          </div>
          <Select
            className="min-h-[44px]"
            value={memoTargetId}
            onChange={(e) => setMemoTargetId(e.target.value)}
            aria-label="메모 대상 선택"
          >
            <option value="">상대 좌석 선택</option>
            {board.candidates.map((c) => (
              <option key={c.app_id} value={c.app_id}>
                {c.seat_code ?? '-'} ({c.birth_year}년생 · {c.job_title ?? '직업 비공개'})
              </option>
            ))}
          </Select>
          <Select
            className="min-h-[44px]"
            value={memoRating}
            onChange={(e) => setMemoRating(e.target.value)}
            aria-label="호감도"
          >
            <option value="5">호감도 ★★★★★ (5점)</option>
            <option value="4">호감도 ★★★★ (4점)</option>
            <option value="3">호감도 ★★★ (3점)</option>
            <option value="2">호감도 ★★ (2점)</option>
            <option value="1">호감도 ★ (1점)</option>
          </Select>
          <Textarea
            rows={2}
            value={memoNote}
            onChange={(e) => setMemoNote(e.target.value)}
            placeholder="기억해 두고 싶은 대화 키워드나 인상"
          />
          <Button className="w-full min-h-[44px]" variant="secondary" disabled={!memoTargetId || saving} onClick={() => void handleSaveMemo()}>
            메모 저장
          </Button>
          {board.memos.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              {board.memos.map((m) => {
                const cand = board.candidates.find((c) => c.app_id === m.target_app_id);
                const isSelected = memoTargetId === m.target_app_id;
                return (
                  <button
                    key={m.target_app_id}
                    type="button"
                    onClick={() => setMemoTargetId(m.target_app_id)}
                    className={`w-full text-left text-xs px-2.5 py-2 rounded-lg min-h-[44px] flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-semibold text-slate-800 shrink-0">{cand?.seat_code ?? '상대'}</span>
                    <span className="flex-1 truncate">{m.note ?? '-'}</span>
                    <span className="tabular-nums text-amber-600 shrink-0">{m.rating ? `${m.rating}점` : ''}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {canVote && board.candidates.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-700">
            <Heart className="w-4 h-4" />
            <span>1~3지망 최종 선택 투표</span>
          </div>
          {[
            { label: '1지망', value: voteRank1, setter: setVoteRank1, msg: voteMsg1, setMsg: setVoteMsg1 },
            { label: '2지망', value: voteRank2, setter: setVoteRank2, msg: voteMsg2, setMsg: setVoteMsg2 },
            { label: '3지망', value: voteRank3, setter: setVoteRank3, msg: voteMsg3, setMsg: setVoteMsg3 },
          ].map((slot) => (
            <div key={slot.label} className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">{slot.label}</label>
              <Select
                className="min-h-[44px]"
                value={slot.value}
                onChange={(e) => slot.setter(e.target.value)}
                aria-label={`${slot.label} 선택`}
              >
                <option value="">선택 안 함</option>
                {board.candidates.map((c) => (
                  <option key={c.app_id} value={c.app_id}>
                    {c.seat_code ?? '-'} ({c.birth_year}년생 · {c.job_title ?? '직업 비공개'})
                  </option>
                ))}
              </Select>
              {slot.value && (
                <Input
                  className="min-h-[44px]"
                  maxLength={120}
                  value={slot.msg}
                  onChange={(e) => slot.setMsg(e.target.value)}
                  placeholder={`${slot.label} 매칭 성사 시 상대에게 전할 한마디 (선택)`}
                  aria-label={`${slot.label} 메시지`}
                />
              )}
            </div>
          ))}
          <Button className="w-full min-h-[44px]" variant="primary" disabled={saving} onClick={() => void handleSubmitVotes()}>
            선택 제출하기
          </Button>
        </div>
      )}

      {!canVote && board.my_votes.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Heart className="w-4 h-4 text-rose-500" />
              <span>내가 제출한 선택 요약</span>
            </div>
            <StatusBadge status="neutral" size="sm">투표 마감</StatusBadge>
          </div>
          <div className="space-y-1.5">
            {board.my_votes.map((v) => {
              const cand = board.candidates.find((c) => c.app_id === v.target_app_id);
              return (
                <div
                  key={`${v.rank}-${v.target_app_id}`}
                  className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700 space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{v.rank}지망</span>
                    <span>
                      {cand?.seat_code ?? '상대'}
                      {cand?.job_title ? ` · ${cand.job_title}` : ''}
                    </span>
                  </div>
                  {v.message && (
                    <p className="text-slate-500">내 한마디: “{v.message}”</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {matches && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <HeartHandshake className="w-4 h-4 text-rose-600" />
              <span>매칭 결과</span>
            </div>
            <StatusBadge status={matches.revealed ? 'success' : 'warning'} size="sm">
              {matches.revealed ? '공개 완료' : revealCountdown ? `공개까지 ${revealCountdown}` : '공개 대기'}
            </StatusBadge>
          </div>

          {!matches.revealed ? (
            <p className="text-xs text-slate-500">
              매칭 결과와 상호 매칭 상대의 연락처는 공개 시각(
              {formatLocalDateTimeDisplay(matches.reveal_at)}) 이후에만 확인됩니다.
            </p>
          ) : matches.matches.length === 0 ? (
            <p className="text-sm text-slate-600 py-2">
              아쉽지만 이번 회차에서는 상호 매칭이 성사되지 않았습니다. 소중한 참여 감사합니다.
            </p>
          ) : (
            <div className="space-y-2">
              {matches.matches.map((m) => (
                <div key={m.target_app_id} className="rounded-xl border border-rose-200 bg-rose-50 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      {m.seat_code ? `[${m.seat_code}] ` : ''}{m.name}
                    </span>
                    <span className="text-xs text-slate-600">{m.job_title ?? ''}</span>
                  </div>
                  {m.message && (
                    <p className="text-xs text-slate-700 bg-white/80 border border-rose-100 rounded-lg px-2.5 py-2">
                      “{m.message}”
                    </p>
                  )}
                  {m.contact_id && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-mono text-rose-800">{m.contact_id}</span>
                      <Button size="sm" variant="outline" className="min-h-[44px]" onClick={() => void copy(m.contact_id ?? '')}>
                        <Copy className="w-3.5 h-3.5 mr-1" /> 연락처 복사
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {isConfirmed && (board.event.status === 'finished' || board.event.status === 'voting') && board.event.nps_campaign_id && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <MessageSquareHeart className="w-4 h-4 text-slate-700" />
              <span>10초 만족도 설문 (NPS)</span>
            </div>
            {board.application.has_submitted_nps && (
              <StatusBadge status="success" size="sm">제출 완료</StatusBadge>
            )}
          </div>

          {board.application.has_submitted_nps ? (
            <p className="text-xs text-slate-600">
              소중한 응답이 정상 접수되었습니다. 참여해 주셔서 감사합니다!
            </p>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-700">
                  지인에게 이번 모임을 추천하실 의향은 몇 점인가요? (0~10점)
                </p>
                <div className="grid grid-cols-6 gap-1.5">
                  {Array.from({ length: 11 }, (_, idx) => {
                    const selected = npsScore === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setNpsScore(idx)}
                        className={`min-h-[44px] rounded-lg border text-sm font-semibold tabular-nums transition-colors ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {idx}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">진행/MC</label>
                  <Select className="min-h-[44px]" value={mcRating} onChange={(e) => setMcRating(e.target.value)} aria-label="진행/MC 평점">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={String(n)}>{n}점</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">장소/분위기</label>
                  <Select className="min-h-[44px]" value={venueRating} onChange={(e) => setVenueRating(e.target.value)} aria-label="장소/분위기 평점">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={String(n)}>{n}점</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">매칭 구성</label>
                  <Select className="min-h-[44px]" value={matchingRating} onChange={(e) => setMatchingRating(e.target.value)} aria-label="매칭 구성 평점">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={String(n)}>{n}점</option>
                    ))}
                  </Select>
                </div>
              </div>

              <Textarea
                rows={2}
                value={npsFeedback}
                onChange={(e) => setNpsFeedback(e.target.value)}
                placeholder="좋았던 점이나 개선이 필요한 부분을 자유롭게 남겨주세요 (선택)"
              />
              <Button
                className="w-full min-h-[44px]"
                variant="primary"
                disabled={submittingNps}
                onClick={() => void handleSubmitNps()}
              >
                {submittingNps ? '제출 중...' : '만족도 설문 제출하기'}
              </Button>
            </div>
          )}
        </div>
      )}

      <Button className="w-full min-h-[44px]" variant="outline" onClick={onBackToList}>
        모집 중인 다른 회차 보기
      </Button>
    </div>
  );
}
