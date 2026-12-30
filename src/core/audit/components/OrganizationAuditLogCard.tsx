import { useState, type FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History, RefreshCw } from 'lucide-react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { isSupabaseConfigured } from '@/lib/supabase';
import { createTenantQueryKey } from '@/core/query/tenantQueryKeys';
import { Button, Money, PageListSkeleton, Select, SettingsCard } from '@/shared/components/ui';
import { listAuditLogs } from '../auditRepository';
import type { AuditEntityType } from '../types';

const ENTITY_FILTER_OPTIONS: { value: '' | AuditEntityType; label: string }[] = [
  { value: '', label: '전체 영역' },
  { value: 'payment', label: '수납 · 정산' },
  { value: 'permissions', label: '직급 · 권한' },
  { value: 'membership', label: '구성원 · 소속' },
  { value: 'customer', label: '원생 · 고객' },
  { value: 'pass', label: '회차권 · 이용권' },
  { value: 'inventory', label: '재고 · 교재' },
];

const ACTION_LABEL: Record<string, string> = {
  tuition_payment_recorded: '수강료 수납',
  combined_payment_recorded: '통합 수납',
  teacher_payroll_confirmed: '강사 급여 정산 확정',
  teacher_payroll_expensed: '강사 급여 지출 등록',
  ledger_daily_closed: '일일 시재 마감 확정',
  ledger_monthly_closed: '월별 장부 마감 확정',
  ledger_monthly_reopened: '월별 장부 마감 해제',
  customer_roster_excel_export: '원생 명부 엑셀 다운로드',
  attendance_records_excel_export: '출결 기록 엑셀 다운로드',
  tuition_invoices_excel_export: '수납 장부 엑셀 다운로드',
  consultation_records_excel_export: '상담 기록 엑셀 다운로드',
  role_created: '직급 생성',
  role_updated: '직급 권한 수정',
  role_deleted: '직급 삭제',
  role_assigned: '구성원 직급 배정',
  created: '생성',
  updated: '수정',
  deleted: '삭제',
  role_changed: '역할 변경',
  granted: '권한 부여',
  revoked: '권한 회수',
};

const ENTITY_LABEL: Record<string, string> = {
  payment: '수납·정산',
  permissions: '권한',
  membership: '구성원',
  customer: '고객',
  pass: '회차권',
  inventory: '재고',
  staff: '직원',
  sale: '판매',
};

function formatDateTime(iso: string): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('ko-KR', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

export const OrganizationAuditLogCard: FC = () => {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;
  const online = isSupabaseConfigured() && Boolean(orgId);

  const [entityType, setEntityType] = useState<'' | AuditEntityType>('');
  const [limit, setLimit] = useState(20);

  const { data: logs = [], isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: createTenantQueryKey(orgId, 'tenant_audit_logs', entityType || 'all', String(limit)),
    enabled: online,
    staleTime: 30_000,
    queryFn: async () => {
      if (!orgId) return [];
      return listAuditLogs({
        organizationId: orgId,
        entityType: entityType || undefined,
        limit,
      });
    },
  });

  return (
    <SettingsCard
      className="sm:p-6"
      title="사업장 주요 변경 · 감사 이력"
      icon={<History className="w-4 h-4 text-slate-700" />}
      action={
        <div className="flex items-center gap-2">
          <div className="w-36">
            <Select
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value as '' | AuditEntityType);
                setLimit(20);
              }}
              aria-label="감사 로그 영역 필터"
            >
              {ENTITY_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
          {online && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />}
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              새로고침
            </Button>
          )}
        </div>
      }
    >
      <p className="text-xs text-slate-500 leading-relaxed">
        수납 처리, 급여 정산, 직급·권한 변경, 엑셀 다운로드 등 주요 운영 작업 이력을 최신 순으로 확인합니다.
      </p>

      {!online ? (
        <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-6 text-center text-xs text-slate-500">
          온라인(DB) 연결 상태에서만 사업장 감사 이력을 조회할 수 있습니다.
        </div>
      ) : isLoading ? (
        <PageListSkeleton rows={3} message="감사 이력 조회" />
      ) : isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-4 text-xs text-rose-700">
          감사 이력을 불러오지 못했습니다. 권한을 확인하거나 잠시 후 다시 시도해 주세요.
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-6 text-center text-xs text-slate-500">
          조회된 감사 이력이 없습니다.
        </div>
      ) : (
        <div className="space-y-3">
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/40 px-4">
            {logs.map((log) => {
              const amount =
                log.afterData && typeof log.afterData.amount === 'number'
                  ? log.afterData.amount
                  : null;
              return (
                <li
                  key={log.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200/80 text-[11px] font-semibold text-slate-600 shrink-0">
                      {ENTITY_LABEL[log.entityType] || log.entityType}
                    </span>
                    <span className="font-semibold text-slate-900 truncate">
                      {ACTION_LABEL[log.action] || log.action}
                    </span>
                    {amount !== null && (
                      <Money
                        amount={amount}
                        className="font-mono font-semibold text-slate-700 shrink-0"
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 shrink-0 tabular-nums">
                    <span className="font-mono truncate max-w-[120px]">{log.entityId}</span>
                    <span>·</span>
                    <span>{formatDateTime(log.createdAt)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          {logs.length >= limit && (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLimit((prev) => prev + 20)}
              >
                이전 이력 더 보기
              </Button>
            </div>
          )}
        </div>
      )}
    </SettingsCard>
  );
};

export default OrganizationAuditLogCard;
