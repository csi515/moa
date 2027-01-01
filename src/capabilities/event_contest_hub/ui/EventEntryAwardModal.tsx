import React, { useEffect, useState } from 'react';
import { Button, Input, Modal, StatusBadge } from '@/shared/components/ui';
import { awardContestEntry, type ContestEntry } from '../domain/eventContestEngine';

export interface EventEntryAwardModalProps {
  isOpen: boolean;
  entry: ContestEntry | null;
  feeNote?: string | null;
  participationMemo?: string | null;
  isSaving?: boolean;
  onClose: () => void;
  onSave: (payload: {
    entryOrder: number;
    scoreDetails: Record<string, number>;
    finalScore: number;
    awardTitle: string;
    certificateIssued: boolean;
    hasScores: boolean;
    feeNote: string;
    participationMemo: string;
  }) => Promise<void> | void;
}

export const EventEntryAwardModal: React.FC<EventEntryAwardModalProps> = ({
  isOpen,
  entry,
  feeNote: initialFeeNote,
  participationMemo: initialMemo,
  isSaving = false,
  onClose,
  onSave,
}) => {
  const [entryOrder, setEntryOrder] = useState('1');
  const [techniqueScore, setTechniqueScore] = useState('');
  const [expressionScore, setExpressionScore] = useState('');
  const [awardTitle, setAwardTitle] = useState('');
  const [feeNote, setFeeNote] = useState('');
  const [participationMemo, setParticipationMemo] = useState('');

  useEffect(() => {
    if (!entry) return;
    setEntryOrder(String(Math.max(1, entry.entryOrder || 1)));
    const tech = entry.scoreDetails?.technique;
    const expr = entry.scoreDetails?.expression;
    setTechniqueScore(Number.isFinite(tech) ? String(tech) : '');
    setExpressionScore(Number.isFinite(expr) ? String(expr) : '');
    setAwardTitle(entry.awardTitle ?? '');
    setFeeNote(initialFeeNote ?? '');
    setParticipationMemo(initialMemo ?? '');
  }, [entry, initialFeeNote, initialMemo]);

  if (!entry) return null;

  const scoresMap: Record<string, number> = {};
  if (techniqueScore.trim() !== '' && Number.isFinite(Number(techniqueScore))) {
    scoresMap.technique = Math.max(0, Math.min(100, Number(techniqueScore)));
  }
  if (expressionScore.trim() !== '' && Number.isFinite(Number(expressionScore))) {
    scoresMap.expression = Math.max(0, Math.min(100, Number(expressionScore)));
  }
  const hasScores = Object.keys(scoresMap).length > 0;
  const previewResult = hasScores
    ? awardContestEntry(entry, scoresMap, awardTitle.trim() || undefined)
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const orderNum = Math.max(1, Math.round(Number(entryOrder) || 1));
    const finalScore = previewResult ? previewResult.finalScore : Math.max(0, entry.finalScore || 0);
    const resolvedAward = previewResult
      ? previewResult.awardTitle ?? ''
      : awardTitle.trim();
    void onSave({
      entryOrder: orderNum,
      scoreDetails: hasScores ? scoresMap : entry.scoreDetails ?? {},
      finalScore,
      awardTitle: resolvedAward,
      certificateIssued: hasScores ? true : entry.certificateIssued,
      hasScores,
      feeNote: feeNote.trim(),
      participationMemo: participationMemo.trim(),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`심사·수상·순번 관리 · ${entry.participantName}`}
      intent="form"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">큐시트 순번</label>
            <Input
              type="number"
              min={1}
              step={1}
              value={entryOrder}
              onChange={(e) => setEntryOrder(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">기교/완성도 (0~100)</label>
            <Input
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={techniqueScore}
              onChange={(e) => setTechniqueScore(e.target.value)}
              placeholder="예: 92"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">표현력 (0~100)</label>
            <Input
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={expressionScore}
              onChange={(e) => setExpressionScore(e.target.value)}
              placeholder="예: 95"
            />
          </div>
        </div>

        {previewResult && (
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="font-semibold text-slate-600">자동 계산 결과:</span>
            <StatusBadge status="info" size="sm">
              평균 {previewResult.finalScore}점
            </StatusBadge>
            <StatusBadge status="success" size="sm">
              {previewResult.awardTitle}
            </StatusBadge>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            수상명 (비우면 점수 기준 자동 부여)
          </label>
          <Input
            type="text"
            value={awardTitle}
            onChange={(e) => setAwardTitle(e.target.value)}
            placeholder="예: 대상 (Grand Prize), 최우수상, 참가상"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">참가비 메모 (현장수령·면제 사유)</label>
            <Input
              type="text"
              value={feeNote}
              onChange={(e) => setFeeNote(e.target.value)}
              placeholder="예: 현장 현금 수령 / 형제 할인 면제"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">상담/불참 메모</label>
            <Input
              type="text"
              value={participationMemo}
              onChange={(e) => setParticipationMemo(e.target.value)}
              placeholder="예: 다음 주 학부모 재통화 예정"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving}>
            취소
          </Button>
          <Button type="submit" variant="primary" disabled={isSaving}>
            {isSaving ? '저장 중...' : '저장'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
