import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  PieChart as PieChartIcon,
  Clock,
  Info,
} from 'lucide-react';
import { PageHeader, SegmentedControl } from '@/shared/components';
import { Button } from '@/shared/components/ui';

/** 경영 분석 월별 추세 데이터 포인트 */
export interface MonthlyTrendPoint {
  month: string;
  totalStudents: number;
  newStudents: number;
  withdrawnStudents: number;
  revenue: number; // 단위: 만원
}

/** 결제 수단별 비중 데이터 */
export interface PaymentDistributionItem {
  method: string;
  amount: number;
  percentage: number;
  color: string;
}

/** 요일/시간대별 공간 가동률 셀 */
export interface HeatmapCell {
  day: string;
  hour: number;
  utilization: number; // 0 ~ 100 (%)
}

export interface ExecutiveAnalyticsHubViewProps {
  embedded?: boolean;
  monthlyTrend?: MonthlyTrendPoint[];
  paymentDistribution?: PaymentDistributionItem[];
  heatmap?: HeatmapCell[];
  collectionRate?: number | null;
}

const DAYS = ['월', '화', '수', '목', '금', '토'] as const;
const HOURS = [13, 14, 15, 16, 17, 18, 19] as const;

/**
 * 경영 성과 분석 허브.
 * 실측 데이터가 주입되지 않은 경우 임의 샘플 숫자를 표시하지 않고 미집계 상태를 정직하게 안내한다.
 */
export const ExecutiveAnalyticsHubView: React.FC<ExecutiveAnalyticsHubViewProps> = ({
  embedded = false,
  monthlyTrend = [],
  paymentDistribution = [],
  heatmap = [],
  collectionRate = null,
}) => {
  const [trendMetric, setTrendMetric] = useState<'students' | 'revenue'>('students');
  const [selectedBar, setSelectedBar] = useState<number | null>(
    monthlyTrend.length > 0 ? monthlyTrend.length - 1 : null
  );

  const hasAnyData =
    monthlyTrend.length > 0 ||
    paymentDistribution.length > 0 ||
    heatmap.length > 0 ||
    collectionRate !== null;

  const latestPoint = monthlyTrend.length > 0 ? monthlyTrend[monthlyTrend.length - 1] : null;
  const previousPoint = monthlyTrend.length > 1 ? monthlyTrend[monthlyTrend.length - 2] : null;
  const netDelta = latestPoint ? latestPoint.newStudents - latestPoint.withdrawnStudents : null;
  const totalRevenue = useMemo(
    () => paymentDistribution.reduce((sum, item) => sum + item.amount, 0),
    [paymentDistribution]
  );

  const maxStudents = useMemo(
    () => Math.max(1, ...monthlyTrend.map((t) => t.totalStudents)),
    [monthlyTrend]
  );
  const maxRevenue = useMemo(
    () => Math.max(1, ...monthlyTrend.map((t) => t.revenue)),
    [monthlyTrend]
  );

  const peakCell = useMemo(() => {
    if (heatmap.length === 0) return null;
    return heatmap.reduce((best, cur) => (cur.utilization > best.utilization ? cur : best));
  }, [heatmap]);

  const avgUtilization = useMemo(() => {
    if (heatmap.length === 0) return null;
    const sum = heatmap.reduce((acc, c) => acc + c.utilization, 0);
    return Math.round((sum / heatmap.length) * 10) / 10;
  }, [heatmap]);

  const activeBarIndex =
    selectedBar !== null && selectedBar >= 0 && selectedBar < monthlyTrend.length
      ? selectedBar
      : null;

  const growthRateLabel = useMemo(() => {
    if (!latestPoint || !previousPoint || previousPoint.totalStudents <= 0) return null;
    const pct = ((latestPoint.totalStudents - previousPoint.totalStudents) / previousPoint.totalStudents) * 100;
    const rounded = Math.round(pct * 10) / 10;
    return `${rounded >= 0 ? '+' : ''}${rounded}%`;
  }, [latestPoint, previousPoint]);

  return (
    <div className={embedded ? 'space-y-6' : 'space-y-6 pb-8'}>
      {!embedded && (
        <PageHeader
          density="compact"
          icon={<TrendingUp className="w-6 h-6 text-slate-800" />}
          title="경영 성과 분석"
          description="회원 증감 추이, 결제 수단 점유율 및 공간 가동률 분석"
        />
      )}

      {!hasAnyData && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700"
        >
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" />
          <p className="leading-relaxed">
            아직 집계된 실측 경영 데이터가 연결되지 않았습니다. 임의 샘플 수치 대신 <strong>미집계</strong> 상태로 표시됩니다.
          </p>
        </div>
      )}

      {/* 1. 상단 핵심 KPI 요약 카드 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-bold">회원 순증 (전월비)</span>
            {growthRateLabel && (
              <span className="text-[10px] font-extrabold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md tabular-nums">
                {growthRateLabel}
              </span>
            )}
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight tabular-nums">
            {latestPoint ? `${latestPoint.totalStudents}명` : '미집계'}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
            {latestPoint && netDelta !== null
              ? `신규 ${latestPoint.newStudents}명 / 이탈 ${latestPoint.withdrawnStudents}명 (순증 ${netDelta >= 0 ? '+' : ''}${netDelta}명)`
              : '집계 데이터 없음'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-bold">이번 달 수납률</span>
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight tabular-nums">
            {collectionRate !== null ? `${collectionRate}%` : '미집계'}
          </p>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-blue-500 h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, Math.max(0, collectionRate ?? 0))}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-bold">피크타임 공간 가동률</span>
            {peakCell && (
              <span className="text-[10px] font-extrabold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md">
                {peakCell.day} {peakCell.hour}시
              </span>
            )}
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight tabular-nums">
            {peakCell ? `${peakCell.utilization}%` : '미집계'}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
            {avgUtilization !== null ? `주간 평균 가동률 ${avgUtilization}%` : '공간 이용 데이터 없음'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-bold">월간 총 매출</span>
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight tabular-nums">
            {latestPoint ? `${latestPoint.revenue.toLocaleString()}만원` : '미집계'}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
            {latestPoint ? `${latestPoint.month} 기준` : '원장 집계 대기'}
          </p>
        </div>
      </div>

      {/* 2. 회원 & 매출 추세 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-slate-800" />
              <span>최근 6개월 성장 트렌드</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              막대를 선택하면 해당 월의 세부 수치를 조회할 수 있습니다.
            </p>
          </div>
          <SegmentedControl
            value={trendMetric}
            options={[
              { value: 'students', label: '회원 수 (명)' },
              { value: 'revenue', label: '매출액 (만원)' },
            ]}
            onChange={(v) => setTrendMetric(v as 'students' | 'revenue')}
            className="w-full sm:w-auto"
          />
        </div>

        {monthlyTrend.length === 0 ? (
          <div className="h-36 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500">
            미집계 — 월별 회원·매출 추이 데이터가 없습니다.
          </div>
        ) : (
          <>
            <div className="pt-4 pb-2">
              <div className="h-48 flex items-end justify-between gap-3 sm:gap-6 border-b border-slate-200 px-2 sm:px-6">
                {monthlyTrend.map((item, idx) => {
                  const isSelected = activeBarIndex === idx;
                  const val = trendMetric === 'students' ? item.totalStudents : item.revenue;
                  const maxVal = trendMetric === 'students' ? maxStudents : maxRevenue;
                  const heightPercent = Math.max(12, Math.round((val / maxVal) * 100));

                  return (
                    <Button
                      type="button"
                      variant="ghost"
                      key={item.month}
                      onClick={() => setSelectedBar(idx)}
                      className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer p-0 min-h-0 h-full hover:bg-transparent"
                    >
                      <span
                        className={`text-[10px] sm:text-xs font-bold transition-all mb-1.5 tabular-nums ${
                          isSelected ? 'text-slate-800 scale-110 font-extrabold' : 'text-slate-400 group-hover:text-slate-700'
                        }`}
                      >
                        {trendMetric === 'students' ? `${val}명` : `${val}만`}
                      </span>
                      <div className="w-full max-w-[48px] h-full flex items-end">
                        <div
                          style={{ height: `${heightPercent}%` }}
                          className={`w-full rounded-t-xl transition-all duration-300 ${
                            isSelected
                              ? 'bg-gradient-to-t from-slate-800 to-slate-900 shadow-md ring-2 ring-slate-400'
                              : 'bg-slate-200 group-hover:bg-slate-300'
                          }`}
                        />
                      </div>
                      <span
                        className={`text-xs font-bold mt-2.5 transition-colors ${
                          isSelected ? 'text-slate-900 font-extrabold' : 'text-slate-500'
                        }`}
                      >
                        {item.month}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </div>

            {activeBarIndex !== null && (
              <div className="bg-slate-50/60 rounded-xl p-3 sm:p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-slate-950 text-sm">
                    {monthlyTrend[activeBarIndex].month} 세부 지표
                  </span>
                  <span className="text-[11px] bg-slate-100 text-slate-800 px-2 py-0.5 rounded-md font-bold tabular-nums">
                    총 {monthlyTrend[activeBarIndex].totalStudents}명
                  </span>
                </div>
                <div className="flex items-center gap-4 text-slate-700 tabular-nums">
                  <span>신규: <strong className="text-emerald-700 font-bold">+{monthlyTrend[activeBarIndex].newStudents}명</strong></span>
                  <span>이탈/휴원: <strong className="text-rose-700 font-bold">-{monthlyTrend[activeBarIndex].withdrawnStudents}명</strong></span>
                  <span>수납 총액: <strong className="text-slate-950 font-bold">{monthlyTrend[activeBarIndex].revenue.toLocaleString()}만원</strong></span>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. 하단 그리드: 결제 수단 비율 + 공간 가동률 히트맵 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-slate-800" />
              <span>결제 수단 비율</span>
            </h3>
            <span className="text-xs text-slate-400">당월 기준</span>
          </div>

          {paymentDistribution.length === 0 ? (
            <div className="h-36 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500">
              미집계 — 결제 수단별 집계 데이터가 없습니다.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
              <div className="relative w-36 h-36 shrink-0">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                  {(() => {
                    let accumulatedPercent = 0;
                    return paymentDistribution.map((item) => {
                      const strokeDasharray = `${item.percentage} ${100 - item.percentage}`;
                      const strokeDashoffset = -accumulatedPercent;
                      accumulatedPercent += item.percentage;
                      return (
                        <circle
                          key={item.method}
                          cx="18"
                          cy="18"
                          r="14"
                          fill="transparent"
                          stroke={item.color}
                          strokeWidth="5"
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={strokeDashoffset}
                          className="transition-all duration-500"
                        />
                      );
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] text-slate-400 font-bold">합계</span>
                  <span className="text-sm font-black text-slate-800 tabular-nums">
                    {totalRevenue.toLocaleString()}만
                  </span>
                </div>
              </div>

              <div className="flex-1 w-full space-y-2.5">
                {paymentDistribution.map((item) => (
                  <div key={item.method} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-semibold text-slate-700">{item.method}</span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="font-bold text-slate-900">{item.amount.toLocaleString()}만원</span>
                      <span className="text-slate-400 text-[11px] w-8 text-right">({item.percentage}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-800" />
                <span>요일·시간대별 공간 가동률</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">색상이 진할수록 혼잡한 시간대입니다.</p>
            </div>
          </div>

          {heatmap.length === 0 ? (
            <div className="h-36 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500">
              미집계 — 시간대별 공간 이용 데이터가 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto no-scrollbar" role="grid" aria-label="요일 및 시간대별 가동률">
              <div className="min-w-[320px] text-center text-[11px] space-y-1">
                <div className="grid grid-cols-[2.5rem_repeat(6,minmax(0,1fr))] items-center" role="row">
                  <div className="py-1 px-1 text-slate-400 font-bold" role="columnheader">시각</div>
                  {DAYS.map((d) => (
                    <div key={d} className="py-1 px-1 text-slate-600 font-bold" role="columnheader">{d}</div>
                  ))}
                </div>
                <div className="divide-y divide-slate-100">
                  {HOURS.map((hr) => (
                    <div key={hr} className="grid grid-cols-[2.5rem_repeat(6,minmax(0,1fr))] items-center" role="row">
                      <div className="py-1 text-slate-400 font-mono text-[10px]" role="rowheader">{hr}시</div>
                      {DAYS.map((d) => {
                        const cell = heatmap.find((c) => c.day === d && c.hour === hr);
                        const rate = cell?.utilization ?? 0;

                        let bgClass = 'bg-slate-100 text-slate-400';
                        if (rate >= 90) bgClass = 'bg-blue-500 text-white font-extrabold';
                        else if (rate >= 75) bgClass = 'bg-slate-300 text-white font-bold';
                        else if (rate >= 50) bgClass = 'bg-slate-200 text-slate-900 font-semibold';
                        else if (rate >= 25) bgClass = 'bg-slate-50 text-slate-700';

                        return (
                          <div key={d} className="p-1" role="gridcell">
                            <div
                              title={`${d}요일 ${hr}시 가동률: ${rate}%`}
                              className={`py-1 rounded-md tabular-nums ${bgClass}`}
                            >
                              {rate}%
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
