import React, { useState } from 'react';
import { CalendarX2, Loader2, RefreshCw } from 'lucide-react';
import { StorageService } from '@/services/storage';
import { getAttendanceBadge } from '@/utils/formatters';
import {
  formatSessionTime,
  getSessionStatusLabel,
} from '@/core/attendance/services/attendanceService';
import { useParentAttendanceSessions } from '@/core/parent/hooks/useParentAttendanceSessions';
import { normalizeIndustryType, type IndustryType } from '@/core/industry/types';
import { showsMakeupList } from '@/core/industry/industryUi';
import { attendanceRecordTitle } from '@/core/attendance/attendanceIndustryCopy';
import { Button, EmptyState, PageListSkeleton } from '@/shared/components/ui';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';

export type MakeupStatus = 'pending' | 'scheduled' | 'completed';

const MAKEUP_STATUS_LABEL: Record<MakeupStatus, string> = {
  pending: '보강 대기',
  scheduled: '보강 예정',
  completed: '보강 완료',
};

/** 성인 수강생 출결 — 학부모 출결 훅 재사용 */
export function CustomerAttendanceView({
  customerId,
  organizationId,
  industryType = 'piano',
  displayName,
}: {
  customerId: string;
  organizationId: string;
  industryType?: IndustryType | string;
  displayName: string;
}) {
  const industry = normalizeIndustryType(industryType);
  const { sessions, todaySession, loading, error, refresh } = useParentAttendanceSessions(
    organizationId,
    customerId,
    30
  );
  const [refreshing, setRefreshing] = useState(false);

  const legacyRecords = StorageService.getAttendance()
    .filter((a) => a.studentId === customerId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30);

  const makeups = showsMakeupList(industry)
    ? StorageService.getMakeupItems()
        .filter((m) => m.studentId === customerId)
        .slice(0, 15)
    : [];

  const title = attendanceRecordTitle(industry, displayName);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-black text-slate-900">{title}</p>
          {todaySession ? (
            <p className="text-[11px] text-emerald-700 font-bold mt-0.5">
              오늘 {getSessionStatusLabel(todaySession).label}
              {todaySession.checkInAt ? ` · ${formatSessionTime(todaySession.checkInAt)}` : ''}
            </p>
          ) : (
            <p className="text-[11px] text-slate-400 mt-0.5">오늘 출결 기록 없음</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={loading || refreshing}
          className="flex items-center gap-1 text-xs font-bold text-slate-800 min-h-[44px] px-2"
        >
          {loading || refreshing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          새로고침
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-100 text-xs text-amber-800 flex items-center justify-between gap-3">
          <span>{error} (저장된 기록을 표시합니다)</span>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => void handleRefresh()}
            disabled={loading || refreshing}
            isLoading={loading || refreshing}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            className="shrink-0"
          >
            다시 시도
          </Button>
        </div>
      )}

      {makeups.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          <h2 className="text-sm font-black text-slate-900">보강 현황</h2>
          {makeups.map((m) => (
            <div key={m.attendanceId} className="py-2 border-b border-slate-50 text-sm">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className="font-semibold text-slate-800">{m.className || '수업'}</p>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                    결석 {m.originalDate}
                    {m.makeUpDate
                      ? ` → 보강 ${m.makeUpDate}${
                          m.makeUpStartTime && m.makeUpEndTime
                            ? ` ${m.makeUpStartTime}–${m.makeUpEndTime}`
                            : ''
                        }`
                      : ''}
                  </p>
                </div>
                <StatusBadge
                  status={
                    m.status === 'completed'
                      ? 'success'
                      : m.status === 'scheduled'
                        ? 'info'
                        : 'warning'
                  }
                  size="sm"
                  className="shrink-0"
                >
                  {MAKEUP_STATUS_LABEL[m.status]}
                </StatusBadge>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
        <h2 className="text-sm font-black text-slate-900">기록</h2>
        {loading && sessions.length === 0 ? (
          <div className="py-2">
            <PageListSkeleton rows={4} />
          </div>
        ) : sessions.length > 0 ? (
          sessions.map((s) => {
            const status = getSessionStatusLabel(s);
            return (
              <div key={s.id} className="py-2 border-b border-slate-50 text-sm">
                <div className="flex justify-between items-center">
                  <span className="font-mono">{s.sessionDate}</span>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-700">{status.label}</span>
                    <p className="text-[10px] text-slate-400 font-mono">
                      {formatSessionTime(s.checkInAt)}
                    </p>
                  </div>
                </div>
                {s.memo && <p className="text-[11px] text-slate-500 mt-1">메모 · {s.memo}</p>}
              </div>
            );
          })
        ) : legacyRecords.length === 0 ? (
          <EmptyState
            icon={<CalendarX2 className="w-8 h-8" />}
            title="출결 기록이 없습니다"
            description="최근 등록된 출석 및 보강 이력이 없습니다. 새로고침해 최신 기록을 확인해 보세요."
            action={{
              label: '새로고침',
              onClick: () => void handleRefresh(),
              icon: <RefreshCw className="w-4 h-4" />,
            }}
            className="border-dashed"
          />
        ) : (
          legacyRecords.map((a) => (
            <div
              key={a.id}
              className="flex justify-between items-center py-2 border-b border-slate-50 text-sm"
            >
              <span className="font-mono">{a.date}</span>
              <StatusBadge semantic={getAttendanceBadge(a.status).label} size="sm">
                {getAttendanceBadge(a.status).label}
              </StatusBadge>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
