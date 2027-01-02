import React from 'react';
import { StandardDataTable } from '@/shared/components';
import type {
  AgingRiskLevel,
  AccountsReceivableAgingSummary,
} from '../domain/billingInvoicingEngine';

interface BillingInvoicingAgingTabProps {
  agingSummary: AccountsReceivableAgingSummary;
}

const BADGE_MAP: Record<AgingRiskLevel, { bg: string; text: string; label: string }> = {
  CRITICAL: { bg: 'bg-rose-100', text: 'text-rose-800', label: '위험 (90일+)' },
  WARNING: { bg: 'bg-orange-100', text: 'text-orange-800', label: '경고 (61-90일)' },
  WATCH: { bg: 'bg-amber-100', text: 'text-amber-800', label: '주의 (31-60일)' },
  NORMAL: { bg: 'bg-blue-100', text: 'text-blue-800', label: '정상 (30일 이내)' },
};

export const BillingInvoicingAgingTab: React.FC<BillingInvoicingAgingTabProps> = ({
  agingSummary,
}) => {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-800">
              거래처별 연체 기간 및 리스크 등급 분류 (총 미수 채권:{' '}
              <span className="text-rose-600 font-extrabold">
                {agingSummary.totalUnpaidAmount.toLocaleString('ko-KR')}원
              </span>
              )
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              기준일: {agingSummary.referenceDate} | 고위험 채권(61일 이상):{' '}
              <span className="font-bold text-rose-600">
                {agingSummary.highRiskTotal.toLocaleString('ko-KR')}원
              </span>
            </p>
          </div>
        </div>

        {agingSummary.memberAgingList.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-slate-400">
            현재 미수금이 발생한 거래처가 없습니다.
          </div>
        ) : (
          <StandardDataTable
            data={agingSummary.memberAgingList}
            keyExtractor={(m) => m.memberOrCompanyId}
            columns={[
              {
                key: 'memberOrCompanyName',
                header: '거래처명',
                className: 'font-bold text-slate-900',
                render: (m) => (
                  <>
                    {m.memberOrCompanyName}
                    <span className="text-[11px] text-slate-400 font-normal ml-1">
                      ({m.unpaidCount}건)
                    </span>
                  </>
                ),
              },
              {
                key: 'riskLevel',
                header: '리스크 등급',
                render: (m) => {
                  const badge = BADGE_MAP[m.riskLevel];
                  return (
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badge.bg} ${badge.text}`}>
                      {badge.label}
                    </span>
                  );
                },
              },
              {
                key: 'totalUnpaidAmount',
                header: '총 미수금',
                className: 'font-extrabold text-slate-900 tabular-nums',
                render: (m) => `${m.totalUnpaidAmount.toLocaleString('ko-KR')}원`,
              },
              {
                key: 'currentAmount',
                header: '30일 이내',
                className: 'text-slate-600 tabular-nums',
                render: (m) => (m.currentAmount > 0 ? `${m.currentAmount.toLocaleString('ko-KR')}원` : '-'),
              },
              {
                key: 'days31To60Amount',
                header: '31~60일',
                className: 'text-amber-700 font-medium tabular-nums',
                render: (m) => (m.days31To60Amount > 0 ? `${m.days31To60Amount.toLocaleString('ko-KR')}원` : '-'),
              },
              {
                key: 'days61To90Amount',
                header: '61~90일',
                className: 'text-orange-700 font-semibold tabular-nums',
                render: (m) => (m.days61To90Amount > 0 ? `${m.days61To90Amount.toLocaleString('ko-KR')}원` : '-'),
              },
              {
                key: 'over90Amount',
                header: '90일 초과',
                className: 'text-rose-700 font-bold tabular-nums',
                render: (m) => (m.over90Amount > 0 ? `${m.over90Amount.toLocaleString('ko-KR')}원` : '-'),
              },
              {
                key: 'maxOverdueDays',
                header: '최대 연체일',
                className: 'font-mono text-slate-600',
                render: (m) => `${m.maxOverdueDays}일 연체`,
              },
              {
                key: 'action',
                header: '조치 권고',
                align: 'right',
                render: (m) => (
                  <>
                    {m.riskLevel === 'CRITICAL' && (
                      <span className="text-[11px] font-bold text-rose-600">법적 조치 착수</span>
                    )}
                    {m.riskLevel === 'WARNING' && (
                      <span className="text-[11px] font-bold text-orange-600">공급 정지 안내</span>
                    )}
                    {m.riskLevel === 'WATCH' && (
                      <span className="text-[11px] font-bold text-amber-600">1차 독촉장 발송</span>
                    )}
                    {m.riskLevel === 'NORMAL' && (
                      <span className="text-[11px] text-slate-400">정상 추이</span>
                    )}
                  </>
                ),
              },
            ]}
          />
        )}
      </div>
    </div>
  );
};
