import React from 'react';
import {
  Building2,
  ExternalLink,
  Sparkles,
  CreditCard,
  Users,
  Activity,
  Clock,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import type {
  AdminTenantDetail,
  AdminTenantSummary,
} from '@/services/admin/adminTenantService';
import { SideDrawer, PageListSkeleton } from '@/shared/components/ui';
import {
  formatDateTimeKo,
  formatRelativeTimeKo,
  formatRoleLabelKo,
} from './adminDateUtils';

interface TenantDetailDrawerProps {
  tenant: AdminTenantSummary | null;
  detail: AdminTenantDetail | null;
  loading: boolean;
  isOpen: boolean;
  onClose: () => void;
  onImpersonate: (tenant: AdminTenantSummary) => void;
  onOpenAddons: (tenant: AdminTenantSummary) => void;
  onOpenPayment: (tenant: AdminTenantSummary) => void;
}

export const TenantDetailDrawer: React.FC<TenantDetailDrawerProps> = ({
  tenant,
  detail,
  loading,
  isOpen,
  onClose,
  onImpersonate,
  onOpenAddons,
  onOpenPayment,
}) => {
  if (!tenant) return null;

  return (
    <SideDrawer
      isOpen={isOpen}
      onClose={onClose}
      side="right"
      widthClassName="w-[min(94vw,38rem)]"
      panelClassName="bg-slate-900 border-slate-700 text-slate-100"
      headerClassName="border-slate-800 bg-slate-900 text-white"
      title={tenant.name}
      description={`${tenant.industryLabel} · 공개코드 ${tenant.publicCode}`}
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
        {/* 상단 빠른 제어 바 */}
        <div className="rounded-2xl bg-slate-800/80 border border-slate-700/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-bold text-slate-200">
                {tenant.subscriptionPlan} 플랜 · 만료 {tenant.subscriptionExpiresAt || '기한 없음'}
              </span>
            </div>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                tenant.isActive
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {tenant.isActive ? '정상 운영' : '일시 정지'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 tabular-nums">
            <div className="bg-slate-900/70 rounded-xl px-3 py-2 border border-slate-700/60">
              <span className="text-[10px] text-slate-400 block">최근 멤버 로그인</span>
              <span className="font-bold text-slate-100">
                {formatRelativeTimeKo(tenant.lastSignInAt)}
              </span>
            </div>
            <div className="bg-slate-900/70 rounded-xl px-3 py-2 border border-slate-700/60">
              <span className="text-[10px] text-slate-400 block">최근 업무 데이터 기록</span>
              <span className="font-bold text-slate-100">
                {formatRelativeTimeKo(tenant.lastActivityAt)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => onImpersonate(tenant)}
              className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              화면 보기 (대리 접속)
            </button>
            <button
              type="button"
              onClick={() => onOpenAddons(tenant)}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-bold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-300" />
              애드온
            </button>
            <button
              type="button"
              onClick={() => onOpenPayment(tenant)}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-bold cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5 text-emerald-300" />
              납부 확인
            </button>
          </div>
        </div>

        {/* 활성 Capability 배지 */}
        {tenant.activeCapabilities && tenant.activeCapabilities.length > 0 && (
          <section className="space-y-2">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              활성화된 기능 모듈 ({tenant.activeCapabilities.length})
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {tenant.activeCapabilities.map((cap) => (
                <span
                  key={cap}
                  className="text-[11px] px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-mono"
                >
                  {cap}
                </span>
              ))}
            </div>
          </section>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl p-4">
            <PageListSkeleton rows={3} message="사업장 상세 사용 현황" />
          </div>
        ) : detail?.rpcUnavailable ? (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/40 p-4 text-xs text-amber-100 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-amber-200">
                상세 사용량 RPC(admin_get_tenant_detail)가 아직 DB에 배포되지 않았습니다.
              </p>
              <p className="text-amber-300/80 mt-1">
                `20261226100000_super_admin_user_and_usage_rpcs.sql` 마이그레이션 적용 후 소속 멤버 목록, 기능별 사용 건수, 감사 로그를 확인할 수 있습니다.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* 기능별 데이터 사용량 */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                기능별 데이터 사용 현황
              </h4>
              {detail && detail.usage.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {detail.usage.map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl bg-slate-800/70 border border-slate-700/80 p-3 space-y-1"
                    >
                      <span className="text-[11px] font-semibold text-slate-400 block">
                        {item.label}
                      </span>
                      <div className="text-lg font-black text-white tabular-nums">
                        {item.count.toLocaleString()}건
                      </div>
                      <span className="text-[10px] text-slate-400 block truncate">
                        최근: {formatRelativeTimeKo(item.lastAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 bg-slate-800/50 rounded-xl p-3 border border-slate-700/60">
                  집계된 사용량 정보가 없습니다.
                </p>
              )}
            </section>

            {/* 소속 계정 목록 */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                소속 계정 목록 ({detail?.members.length ?? 0}명)
              </h4>
              {detail && detail.members.length > 0 ? (
                <div className="space-y-2">
                  {detail.members.map((m) => (
                    <div
                      key={`${m.userId}-${m.role}`}
                      className="rounded-xl bg-slate-800/70 border border-slate-700/80 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">
                            {m.fullName || '이름 미입력'}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                              m.role === 'owner'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-blue-500/20 text-blue-300'
                            }`}
                          >
                            {formatRoleLabelKo(m.role)}
                          </span>
                          {!m.isActive && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                              비활성
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                          {m.email || '-'}
                        </p>
                      </div>
                      <div className="text-right shrink-0 text-[11px] text-slate-300 tabular-nums">
                        <span className="block text-[10px] text-slate-400">최근 로그인</span>
                        {formatRelativeTimeKo(m.lastSignInAt)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 bg-slate-800/50 rounded-xl p-3 border border-slate-700/60">
                  연결된 계정이 없습니다.
                </p>
              )}
            </section>

            {/* 최근 감사·활동 타임라인 */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                최근 활동/감사 로그 ({detail?.recentAuditLogs.length ?? 0}건)
              </h4>
              {detail && detail.recentAuditLogs.length > 0 ? (
                <div className="space-y-1.5">
                  {detail.recentAuditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl bg-slate-800/60 border border-slate-700/70 px-3 py-2 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-100">{log.action}</span>
                        {log.entityType && (
                          <span className="ml-1.5 text-[10px] text-slate-400 font-mono">
                            ({log.entityType})
                          </span>
                        )}
                        {log.actorEmail && (
                          <p className="text-[10px] text-slate-400 truncate">{log.actorEmail}</p>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                        {formatDateTimeKo(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 bg-slate-800/50 rounded-xl p-3 border border-slate-700/60">
                  최근 기록된 감사 로그가 없습니다.
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </SideDrawer>
  );
};
