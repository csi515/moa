import React, { useMemo, useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { showToast } from '@/shared/feedback/uiFeedback';
import { useClipboard } from '@/shared/hooks/useClipboard';
import { Download, Printer } from 'lucide-react';
import {
  assembleContestCueSheet,
  renderContestSvgAward,
  type EventContest,
  type ContestEntry,
} from '../domain/eventContestEngine';
import {
  downloadContestSvgAward,
  printContestSvgAwards,
} from '../domain/eventNoticeAndAwardHelpers';
import {
  PageListSkeleton,
  Button,
  Input,
  Modal,
  Select,
  StandardDataTable,
  StatusBadge,
} from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';

type RawRecord = Record<string, unknown>;

function mapContestRow(row: RawRecord): EventContest {
  return {
    id: String(row.id ?? ''),
    organizationId: String(row.organizationId ?? row.organization_id ?? ''),
    title: String(row.title ?? ''),
    eventCategory: ((row.eventCategory ?? row.event_category ?? 'concert') as EventContest['eventCategory']),
    eventDate: String(row.eventDate ?? row.event_date ?? ''),
    venueName: String(row.venueName ?? row.venue_name ?? ''),
    entryFee: Number(row.entryFee ?? row.entry_fee ?? 0),
    registrationDeadline: String(row.registrationDeadline ?? row.registration_deadline ?? ''),
    status: ((row.status ?? 'open') as EventContest['status']),
  };
}

function mapEntryRow(row: RawRecord): ContestEntry {
  return {
    id: String(row.id ?? ''),
    organizationId: String(row.organizationId ?? row.organization_id ?? ''),
    contestId: String(row.contestId ?? row.contest_id ?? ''),
    participantId: (row.participantId ?? row.participant_id ?? null) as string | null,
    participantName: String(row.participantName ?? row.participant_name ?? ''),
    performancePiece: String(row.performancePiece ?? row.performance_piece ?? ''),
    entryOrder: Number(row.entryOrder ?? row.entry_order ?? 0),
    scoreDetails: ((row.scoreDetails ?? row.score_details ?? {}) as Record<string, number>),
    finalScore: Number(row.finalScore ?? row.final_score ?? 0),
    awardTitle: (row.awardTitle ?? row.award_title ?? null) as string | null,
    certificateIssued: Boolean(row.certificateIssued ?? row.certificate_issued ?? false),
    status: ((row.status ?? 'registered') as ContestEntry['status']),
  };
}

const EVENT_CATEGORY_LABEL: Record<EventContest['eventCategory'], string> = {
  concert: '연주회/발표회',
  contest: '콩쿠르/대회',
  exhibition: '전시회',
  tournament: '토너먼트',
};

export const EventContestHubView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'contests' | 'entries' | 'create'>('contests');
  const [title, setTitle] = useState('');
  const [eventCategory, setEventCategory] = useState<'concert' | 'contest'>('concert');
  const [eventDate, setEventDate] = useState(todayIsoLocal());
  const [venueName, setVenueName] = useState('');
  const [entryFee, setEntryFee] = useState(0);
  const [cueSheetText, setCueSheetText] = useState<string | null>(null);
  const [previewAward, setPreviewAward] = useState<{ contest: EventContest; entry: ContestEntry } | null>(null);
  const { copy: copyText } = useClipboard();

  // 1. 행사 목록 조회 (core.event_contests — snake_case/camelCase 안전 매핑)
  const { query: contestQuery } = useList<RawRecord>({
    resource: 'event_contests',
    pagination: { pageSize: 20 },
  });
  const contests = useMemo(
    () => (contestQuery?.data?.data ?? []).map(mapContestRow),
    [contestQuery?.data?.data]
  );
  const isLoading = contestQuery?.isLoading;

  // 2. 참가자 목록 조회 (core.event_contest_entries)
  const { query: entryQuery } = useList<RawRecord>({
    resource: 'event_contest_entries',
    pagination: { pageSize: 50 },
  });
  const entries = useMemo(
    () => (entryQuery?.data?.data ?? []).map(mapEntryRow),
    [entryQuery?.data?.data]
  );

  // 3. 신규 행사 등록 뮤테이션
  const { mutate: createContest } = useCreate();
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateContest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsCreating(true);
    createContest(
      {
        resource: 'event_contests',
        values: {
          title: title.trim(),
          event_category: eventCategory,
          event_date: eventDate,
          venue_name: venueName.trim(),
          entry_fee: Math.max(0, Number(entryFee) || 0),
          registration_deadline: eventDate,
          rubric_criteria: [
            { id: 'technique', name: '기교 및 완성도', maxScore: 100 },
            { id: 'expression', name: '예술적 표현력', maxScore: 100 },
          ],
          status: 'open',
        },
      },
      {
        onSuccess: () => {
          setIsCreating(false);
          setTitle('');
          setActiveTab('contests');
          showToast('행사가 개설되었습니다.', 'success');
        },
        onError: (err) => {
          setIsCreating(false);
          showToast.error(err, '행사 개설에 실패했습니다.');
        },
      }
    );
  };

  const handleCopyCueSheet = (contest: EventContest) => {
    const contestEntries = entries.filter((e) => e.contestId === contest.id);
    const text = assembleContestCueSheet(contest, contestEntries);
    setCueSheetText(text);
    void copyText(text).then((ok) => {
      if (ok) {
        showToast('무대 큐시트가 클립보드에 복사되었습니다.', 'success');
      } else {
        showToast('클립보드 복사에 실패했습니다. 미리보기에서 복사해 주세요.', 'warning');
      }
    });
  };

  return (
    <div className="max-w-6xl mx-auto w-full p-6 space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">
          원내 발표회·대회 참가 접수 & 큐시트/심사대
        </h1>
        <p className="text-sm text-slate-600 mt-1.5">
          연주회·콩쿠르·전시회 등 행사 참가자 등번호 채번, 무대 큐시트 및 W3C SVG 전자 상장 (`core.event_contests` DB 연동)
        </p>
      </header>

      {/* 큐시트 복사 미리보기 */}
      {cueSheetText && (
        <div className="bg-slate-900 text-slate-50 p-4 rounded-xl font-mono whitespace-pre-wrap text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sky-400 font-bold">무대 큐시트 미리보기</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-slate-300 hover:text-white"
              onClick={() => setCueSheetText(null)}
            >
              닫기
            </Button>
          </div>
          {cueSheetText}
        </div>
      )}

      {/* SVG 상장 미리보기 모달 */}
      <Modal
        isOpen={Boolean(previewAward)}
        onClose={() => setPreviewAward(null)}
        title={
          previewAward
            ? `${previewAward.entry.participantName} · 모바일 SVG 상장`
            : '모바일 SVG 상장'
        }
        maxWidth="lg"
      >
        {previewAward && (
          <div className="p-5 space-y-3">
            <div
              className="max-w-md mx-auto border border-slate-200 rounded-xl overflow-hidden bg-white"
              dangerouslySetInnerHTML={{
                __html: renderContestSvgAward(previewAward.contest, previewAward.entry),
              }}
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                leftIcon={<Download className="w-4 h-4" />}
                onClick={() => {
                  const ok = downloadContestSvgAward(previewAward.contest, previewAward.entry);
                  if (ok) {
                    showToast('SVG 상장 파일이 다운로드되었습니다.', 'success');
                  } else {
                    showToast('파일 다운로드를 지원하지 않는 환경입니다.', 'warning');
                  }
                }}
              >
                SVG 다운로드
              </Button>
              <Button
                type="button"
                variant="primary"
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => {
                  const ok = printContestSvgAwards(previewAward.contest, [previewAward.entry]);
                  if (!ok) {
                    showToast('팝업이 차단되어 인쇄 창을 열 수 없습니다.', 'warning');
                  }
                }}
              >
                인쇄
              </Button>
              <Button type="button" variant="secondary" onClick={() => setPreviewAward(null)}>
                닫기
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* 탭 네비게이션 */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <Button
          type="button"
          variant={activeTab === 'contests' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('contests')}
        >
          진행 행사 목록 ({contests.length})
        </Button>
        <Button
          type="button"
          variant={activeTab === 'entries' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('entries')}
        >
          참가자 & 큐시트 순번 ({entries.length})
        </Button>
        <Button
          type="button"
          variant={activeTab === 'create' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('create')}
        >
          + 새 연주회/대회 개설
        </Button>
      </div>

      {activeTab === 'contests' && (
        <div>
          {isLoading ? (
            <PageListSkeleton rows={4} message="행사 목록 로딩" />
          ) : contests.length === 0 ? (
            <div className="p-12 text-center bg-slate-50 rounded-xl text-sm text-slate-500 border border-slate-200">
              예정된 발표회 또는 대회가 없습니다.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {contests.map((c) => (
                <div
                  key={c.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-base font-bold text-slate-900">{c.title}</span>
                      <StatusBadge status="success" size="sm">
                        {EVENT_CATEGORY_LABEL[c.eventCategory] || '행사'}
                      </StatusBadge>
                    </div>
                    <div className="mt-3 text-xs text-slate-600 space-y-1 tabular-nums">
                      <div>일시: {c.eventDate || '-'}</div>
                      <div>장소: {c.venueName || '-'}</div>
                      <div>참가비: {formatCurrency(c.entryFee)}</div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyCueSheet(c)}
                    className="w-full"
                  >
                    무대 큐시트 조립 및 복사
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'entries' && (
        <div>
          {entries.length === 0 ? (
            <div className="p-12 text-center bg-slate-50 rounded-xl text-sm text-slate-500 border border-slate-200">
              접수된 참가자가 없습니다.
            </div>
          ) : (
            <StandardDataTable
              data={entries}
              keyExtractor={(ent) => ent.id}
              columns={[
                {
                  key: 'entryOrder',
                  header: '등번호',
                  className: 'whitespace-nowrap',
                  render: (ent) => (
                    <span className="font-bold text-blue-700 tabular-nums">
                      No.{String(ent.entryOrder).padStart(2, '0')}
                    </span>
                  ),
                },
                {
                  key: 'participantName',
                  header: '참가자명',
                  className: 'whitespace-nowrap max-w-[140px]',
                  render: (ent) => (
                    <span className="block truncate font-medium text-slate-900" title={ent.participantName}>
                      {ent.participantName}
                    </span>
                  ),
                },
                {
                  key: 'performancePiece',
                  header: '발표/연주곡',
                  className: 'max-w-[220px]',
                  render: (ent) => (
                    <span className="block truncate text-slate-600" title={ent.performancePiece}>
                      {ent.performancePiece || '-'}
                    </span>
                  ),
                },
                {
                  key: 'finalScore',
                  header: '심사 총점',
                  className: 'whitespace-nowrap',
                  render: (ent) => (
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {ent.finalScore > 0 ? `${ent.finalScore}점` : '미심사'}
                    </span>
                  ),
                },
                {
                  key: 'awardTitle',
                  header: '수상 내역',
                  className: 'max-w-[160px]',
                  render: (ent) => (
                    <StatusBadge status={ent.awardTitle ? 'warning' : 'neutral'} size="sm" className="max-w-full truncate">
                      {ent.awardTitle || '심사 대기'}
                    </StatusBadge>
                  ),
                },
                {
                  key: 'actions',
                  header: '액션',
                  className: 'whitespace-nowrap',
                  render: (ent) => {
                    const matchedContest = contests.find((c) => c.id === ent.contestId);
                    if (!matchedContest) return null;
                    return (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewAward({ contest: matchedContest, entry: ent })}
                      >
                        상장 보기
                      </Button>
                    );
                  },
                },
              ]}
            />
          )}
        </div>
      )}

      {activeTab === 'create' && (
        <form
          onSubmit={handleCreateContest}
          className="max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">새 발표회 / 콩쿠르 개설</h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">행사명 *</label>
            <Input
              type="text"
              inputSize="sm"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 가을 정기 연주회 / 원내 콩쿠르"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">유형 *</label>
              <Select
                selectSize="sm"
                value={eventCategory}
                onChange={(e) => setEventCategory(e.target.value as 'concert' | 'contest')}
              >
                <option value="concert">연주회/발표회</option>
                <option value="contest">콩쿠르/대회</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">행사 일자 *</label>
              <Input
                type="date"
                inputSize="sm"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">참가비 (원)</label>
              <Input
                type="number"
                inputSize="sm"
                value={entryFee}
                onChange={(e) => setEntryFee(Math.max(0, Number(e.target.value) || 0))}
                min={0}
                step={5000}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">개최 장소 *</label>
              <Input
                type="text"
                inputSize="sm"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                placeholder="예: 본원 홀"
                required
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={isCreating}
            isLoading={isCreating}
            className="w-full"
          >
            {isCreating ? '개설 처리 중...' : '행사 개설 및 참가 접수 시작'}
          </Button>
        </form>
      )}
    </div>
  );
};
