import { Heart, MessageSquareHeart, NotebookPen } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Textarea } from '@/shared/components/ui/Textarea';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import type { DatingParticipantBoard } from '../services/publicDatingService';

interface ParticipantMemoSectionProps {
  board: DatingParticipantBoard;
  memoTargetId: string;
  memoRating: string;
  memoNote: string;
  saving: boolean;
  onMemoTargetChange: (id: string) => void;
  onMemoRatingChange: (rating: string) => void;
  onMemoNoteChange: (note: string) => void;
  onSaveMemo: () => void;
}

export function ParticipantMemoSection({
  board,
  memoTargetId,
  memoRating,
  memoNote,
  saving,
  onMemoTargetChange,
  onMemoRatingChange,
  onMemoNoteChange,
  onSaveMemo,
}: ParticipantMemoSectionProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <NotebookPen className="w-4 h-4 text-slate-700" />
        <span>개인 대화 메모 (본인만 확인 가능)</span>
      </div>
      <Select
        className="min-h-[44px]"
        value={memoTargetId}
        onChange={(e) => onMemoTargetChange(e.target.value)}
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
        onChange={(e) => onMemoRatingChange(e.target.value)}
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
        onChange={(e) => onMemoNoteChange(e.target.value)}
        placeholder="기억해 두고 싶은 대화 키워드나 인상"
      />
      <Button
        className="w-full min-h-[44px]"
        variant="secondary"
        disabled={!memoTargetId || saving}
        onClick={onSaveMemo}
      >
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
                onClick={() => onMemoTargetChange(m.target_app_id)}
                className={`w-full text-left text-xs px-2.5 py-2 rounded-lg min-h-[44px] flex items-center justify-between gap-2 transition-colors ${
                  isSelected ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="font-semibold text-slate-800 shrink-0">
                  {cand?.seat_code ?? '상대'}
                </span>
                <span className="flex-1 truncate">{m.note ?? '-'}</span>
                <span className="tabular-nums text-amber-600 shrink-0">
                  {m.rating ? `${m.rating}점` : ''}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface ParticipantVoteSectionProps {
  board: DatingParticipantBoard;
  canVote: boolean;
  saving: boolean;
  voteRank1: string;
  voteRank2: string;
  voteRank3: string;
  voteMsg1: string;
  voteMsg2: string;
  voteMsg3: string;
  setVoteRank1: (v: string) => void;
  setVoteRank2: (v: string) => void;
  setVoteRank3: (v: string) => void;
  setVoteMsg1: (v: string) => void;
  setVoteMsg2: (v: string) => void;
  setVoteMsg3: (v: string) => void;
  onSubmitVotes: () => void;
}

export function ParticipantVoteSection({
  board,
  canVote,
  saving,
  voteRank1,
  voteRank2,
  voteRank3,
  voteMsg1,
  voteMsg2,
  voteMsg3,
  setVoteRank1,
  setVoteRank2,
  setVoteRank3,
  setVoteMsg1,
  setVoteMsg2,
  setVoteMsg3,
  onSubmitVotes,
}: ParticipantVoteSectionProps) {
  if (canVote && board.candidates.length > 0) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-rose-700">
          <Heart className="w-4 h-4" />
          <span>1~3지망 최종 선택 투표</span>
        </div>
        {[
          {
            label: '1지망',
            value: voteRank1,
            setter: setVoteRank1,
            msg: voteMsg1,
            setMsg: setVoteMsg1,
          },
          {
            label: '2지망',
            value: voteRank2,
            setter: setVoteRank2,
            msg: voteMsg2,
            setMsg: setVoteMsg2,
          },
          {
            label: '3지망',
            value: voteRank3,
            setter: setVoteRank3,
            msg: voteMsg3,
            setMsg: setVoteMsg3,
          },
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
        <Button
          className="w-full min-h-[44px]"
          variant="primary"
          disabled={saving}
          onClick={onSubmitVotes}
        >
          선택 제출하기
        </Button>
      </div>
    );
  }

  if (!canVote && board.my_votes.length > 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Heart className="w-4 h-4 text-rose-500" />
            <span>내가 제출한 선택 요약</span>
          </div>
          <StatusBadge status="neutral" size="sm">
            투표 마감
          </StatusBadge>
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
                {v.message && <p className="text-slate-500">내 한마디: “{v.message}”</p>}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
}

interface ParticipantNpsCardProps {
  hasSubmitted: boolean;
  npsScore: number;
  mcRating: string;
  venueRating: string;
  matchingRating: string;
  npsFeedback: string;
  submittingNps: boolean;
  onScoreChange: (score: number) => void;
  onMcRatingChange: (val: string) => void;
  onVenueRatingChange: (val: string) => void;
  onMatchingRatingChange: (val: string) => void;
  onFeedbackChange: (val: string) => void;
  onSubmitNps: () => void;
}

export function ParticipantNpsCard({
  hasSubmitted,
  npsScore,
  mcRating,
  venueRating,
  matchingRating,
  npsFeedback,
  submittingNps,
  onScoreChange,
  onMcRatingChange,
  onVenueRatingChange,
  onMatchingRatingChange,
  onFeedbackChange,
  onSubmitNps,
}: ParticipantNpsCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <MessageSquareHeart className="w-4 h-4 text-slate-700" />
          <span>10초 만족도 설문 (NPS)</span>
        </div>
        {hasSubmitted && (
          <StatusBadge status="success" size="sm">
            제출 완료
          </StatusBadge>
        )}
      </div>

      {hasSubmitted ? (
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
                    onClick={() => onScoreChange(idx)}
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
              <Select
                className="min-h-[44px]"
                value={mcRating}
                onChange={(e) => onMcRatingChange(e.target.value)}
                aria-label="진행/MC 평점"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={String(n)}>
                    {n}점
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">장소/분위기</label>
              <Select
                className="min-h-[44px]"
                value={venueRating}
                onChange={(e) => onVenueRatingChange(e.target.value)}
                aria-label="장소/분위기 평점"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={String(n)}>
                    {n}점
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">매칭 구성</label>
              <Select
                className="min-h-[44px]"
                value={matchingRating}
                onChange={(e) => onMatchingRatingChange(e.target.value)}
                aria-label="매칭 구성 평점"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={String(n)}>
                    {n}점
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <Textarea
            rows={2}
            value={npsFeedback}
            onChange={(e) => onFeedbackChange(e.target.value)}
            placeholder="좋았던 점이나 개선이 필요한 부분을 자유롭게 남겨주세요 (선택)"
          />
          <Button
            className="w-full min-h-[44px]"
            variant="primary"
            disabled={submittingNps}
            onClick={onSubmitNps}
          >
            {submittingNps ? '제출 중...' : '만족도 설문 제출하기'}
          </Button>
        </div>
      )}
    </div>
  );
}
