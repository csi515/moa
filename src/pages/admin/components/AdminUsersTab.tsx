import React, { useMemo, useState } from 'react';
import {
  Users,
  Search,
  Building2,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Eye,
  X,
  RotateCcw,
} from 'lucide-react';
import type {
  AdminRegisteredUser,
  AdminUserMembership,
} from '@/services/admin/adminTenantService';
import { Input, PageListSkeleton, Select } from '@/shared/components/ui';
import {
  formatDateTimeKo,
  formatRelativeTimeKo,
  formatRoleLabelKo,
} from './adminDateUtils';

interface AdminUsersTabProps {
  users: AdminRegisteredUser[];
  loading: boolean;
  rpcUnavailable: boolean;
  errorMessage?: string;
  onRefresh: () => void;
  onImpersonateOrg: (organizationId: string, organizationName: string) => void;
  onOpenTenantDetail: (organizationId: string) => void;
}

type MembershipFilter = 'all' | 'assigned' | 'unassigned';

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  users,
  loading,
  rpcUnavailable,
  errorMessage,
  onRefresh,
  onImpersonateOrg,
  onOpenTenantDetail,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [membershipFilter, setMembershipFilter] = useState<MembershipFilter>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  const stats = useMemo(() => {
    const total = users.length;
    const assigned = users.filter((u) => u.memberships.length > 0).length;
    const unassigned = total - assigned;
    const now = Date.now();
    const activeWeek = users.filter((u) => {
      if (!u.lastSignInAt) return false;
      const ms = new Date(u.lastSignInAt).getTime();
      return !isNaN(ms) && now - ms <= 7 * 24 * 60 * 60 * 1000;
    }).length;
    return { total, assigned, unassigned, activeWeek };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !q ||
        u.email.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        u.memberships.some(
          (m) =>
            m.organizationName.toLowerCase().includes(q) ||
            m.publicCode.toLowerCase().includes(q)
        );

      const matchesMembership =
        membershipFilter === 'all'
          ? true
          : membershipFilter === 'assigned'
            ? u.memberships.length > 0
            : u.memberships.length === 0;

      const matchesRole =
        roleFilter === 'all' ||
        u.memberships.some((m) => m.role === roleFilter);

      return matchesSearch && matchesMembership && matchesRole;
    });
  }, [users, searchTerm, membershipFilter, roleFilter]);

  const hasFilters =
    Boolean(searchTerm.trim()) ||
    membershipFilter !== 'all' ||
    roleFilter !== 'all';

  const renderMembershipBadge = (m: AdminUserMembership) => (
    <div
      key={`${m.organizationId}-${m.role}`}
      className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/80 text-xs"
    >
      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      <button
        type="button"
        onClick={() => onOpenTenantDetail(m.organizationId)}
        className="font-bold text-slate-100 hover:text-blue-300 underline-offset-2 hover:underline cursor-pointer text-left"
      >
        {m.organizationName}
      </button>
      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
        {m.industryLabel}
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
      {!m.orgIsActive && (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
          정지됨
        </span>
      )}
      <button
        type="button"
        onClick={() => onImpersonateOrg(m.organizationId, m.organizationName)}
        className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-[10px] font-bold transition-colors cursor-pointer"
        title={`${m.organizationName} 화면으로 대리 접속`}
      >
        <ExternalLink className="w-3 h-3" />
        화면 보기
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
      {rpcUnavailable && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-amber-200">
                가입 계정 전수 조회 RPC(admin_list_registered_users)가 아직 DB에 배포되지 않았습니다.
              </p>
              <p className="text-amber-300/80 mt-0.5">
                마이그레이션(`20261226100000_super_admin_user_and_usage_rpcs.sql`)을 Supabase에 적용하면 전체 가입자, 최근 로그인, 사업장 소속 현황이 표시됩니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 font-bold shrink-0 cursor-pointer"
          >
            다시 조회
          </button>
        </div>
      )}

      {!rpcUnavailable && errorMessage && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/60 p-4 flex items-center justify-between gap-3 text-xs text-rose-100">
          <span className="font-semibold">{errorMessage}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 font-bold shrink-0 cursor-pointer"
          >
            재시도
          </button>
        </div>
      )}

      {/* 요약 KPI 4개 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setMembershipFilter('all')}
          className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-colors cursor-pointer ${
            membershipFilter === 'all'
              ? 'border-white/70 ring-2 ring-white/25'
              : 'border-slate-700/80 hover:border-slate-500'
          }`}
        >
          <span className="text-xs font-bold text-slate-400 block mb-1">전체 가입 계정</span>
          <div className="text-2xl font-black text-white tabular-nums">{stats.total}명</div>
        </button>

        <button
          type="button"
          onClick={() => setMembershipFilter('assigned')}
          className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-colors cursor-pointer ${
            membershipFilter === 'assigned'
              ? 'border-emerald-400 ring-2 ring-emerald-500/30'
              : 'border-emerald-500/25 hover:border-emerald-400/60'
          }`}
        >
          <span className="text-xs font-bold text-emerald-400 block mb-1">사업장 소속 계정</span>
          <div className="text-2xl font-black text-emerald-300 tabular-nums">{stats.assigned}명</div>
        </button>

        <button
          type="button"
          onClick={() => setMembershipFilter('unassigned')}
          className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-colors cursor-pointer ${
            membershipFilter === 'unassigned'
              ? 'border-amber-400 ring-2 ring-amber-500/30'
              : 'border-amber-500/25 hover:border-amber-400/60'
          }`}
        >
          <span className="text-xs font-bold text-amber-400 block mb-1">미소속 (온보딩 대기)</span>
          <div className="text-2xl font-black text-amber-300 tabular-nums">{stats.unassigned}명</div>
        </button>

        <div className="p-4 rounded-2xl bg-slate-800/80 border border-blue-500/25 text-left">
          <span className="text-xs font-bold text-blue-400 block mb-1">최근 7일 로그인</span>
          <div className="text-2xl font-black text-blue-300 tabular-nums">{stats.activeWeek}명</div>
        </div>
      </div>

      {/* 검색 및 필터 바 */}
      <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700/70 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex-1 min-w-0">
          <Input
            type="text"
            inputSize="md"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onClear={() => setSearchTerm('')}
            leftIcon={<Search className="w-4 h-4 text-slate-400" />}
            placeholder="이름, 이메일, 소속 사업장명 또는 공개코드 검색..."
            className="bg-slate-900 border-slate-600 text-slate-100 placeholder-slate-400 focus:border-blue-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-36">
            <Select
              aria-label="소속 상태 필터"
              value={membershipFilter}
              onChange={(e) => setMembershipFilter(e.target.value as MembershipFilter)}
              options={[
                { value: 'all', label: '소속 전체' },
                { value: 'assigned', label: '사업장 소속' },
                { value: 'unassigned', label: '미소속 계정' },
              ]}
            />
          </div>

          <div className="w-36">
            <Select
              aria-label="역할 필터"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              options={[
                { value: 'all', label: '역할 전체' },
                { value: 'owner', label: '원장/대표' },
                { value: 'staff', label: '직원/강사' },
                { value: 'parent', label: '학부모' },
                { value: 'customer', label: '고객/회원' },
              ]}
            />
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setMembershipFilter('all');
                setRoleFilter('all');
              }}
              className="inline-flex items-center gap-1 min-h-[44px] px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              초기화
            </button>
          )}
        </div>
      </div>

      {/* 목록 */}
      {loading ? (
        <div className="bg-white rounded-2xl p-4">
          <PageListSkeleton rows={5} message="가입 계정 목록" />
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="bg-slate-800/50 rounded-2xl border border-slate-700/80 p-10 text-center space-y-3">
          <Users className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-bold text-slate-200">
            {rpcUnavailable
              ? 'DB 마이그레이션 적용 후 가입 계정을 확인할 수 있습니다.'
              : '조건에 일치하는 가입 계정이 없습니다.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setMembershipFilter('all');
                setRoleFilter('all');
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              필터 초기화
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((u) => (
            <div
              key={u.userId}
              className="rounded-2xl bg-slate-800/60 border border-slate-700/80 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-slate-600 transition-colors"
            >
              {/* 좌측: 계정 기본 정보 */}
              <div className="min-w-0 space-y-1.5 lg:w-[34%] shrink-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-white text-sm truncate">
                    {u.fullName || '이름 미입력'}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-700 text-slate-200 font-semibold uppercase">
                    {u.provider}
                  </span>
                  {u.emailConfirmedAt ? (
                    <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      인증됨
                    </span>
                  ) : (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold">
                      미인증
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 font-mono truncate">{u.email || '-'}</p>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 tabular-nums">
                  <span>가입: {formatDateTimeKo(u.createdAt)}</span>
                  <span className="inline-flex items-center gap-1 text-slate-200 font-semibold">
                    <Clock className="w-3 h-3 text-blue-400" />
                    최근 로그인: {formatRelativeTimeKo(u.lastSignInAt)}
                  </span>
                </div>
              </div>

              {/* 우측: 소속 사업장 & 바로가기 */}
              <div className="flex-1 min-w-0">
                {u.memberships.length === 0 ? (
                  <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 font-semibold">
                    <Eye className="w-3.5 h-3.5 text-amber-400" />
                    소속된 사업장이 없습니다 (회원가입 후 온보딩 미완료 상태)
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {u.memberships.map((m) => renderMembershipBadge(m))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
