import React from 'react';
import { Button, Input, Modal } from '@/shared/components';
import {
  grantMemberFeaturePermission,
  type DynamicMemberRow,
  type DynamicRoleRow,
} from '@/core/organizations/services/dynamicRoleService';
import { listEnabledPermissionLabels } from '@/domain/permissionCatalog';

export const FEATURE_ASSIGNMENT_OPTIONS = [
  { key: 'resources:manage', label: '공용자원/총무 담당', desc: '회의실·업무차량 자원 등록 및 승인' },
  { key: 'volunteer:manage', label: '봉사활동 담당', desc: '봉사 프로그램 개설 및 신청자 확정' },
  { key: 'grievances_manage', label: '노경 건의함 담당', desc: '고충 건의함 열람 및 답변 등록' },
  { key: 'shuttle:manage', label: '통근 셔틀 담당', desc: '셔틀 노선 및 배차 스케줄 관리' },
  { key: 'meal_survey:manage', label: '식수인원 조사 담당', desc: '식사 슬롯·식수 현황 관리' },
] as const;

export interface MemberRoleAssignModalProps {
  assignTarget: DynamicMemberRow | null;
  roles: DynamicRoleRow[];
  selectedRoleId: string;
  selectedRole: DynamicRoleRow | null | undefined;
  scopedCapIds: readonly string[];
  assignReason: string;
  submitting: boolean;
  onChangeRoleId: (roleId: string) => void;
  onChangeReason: (reason: string) => void;
  onClose: () => void;
  onAssign: () => void;
}

export const MemberRoleAssignModal: React.FC<MemberRoleAssignModalProps> = ({
  assignTarget,
  roles,
  selectedRoleId,
  selectedRole,
  scopedCapIds,
  assignReason,
  submitting,
  onChangeRoleId,
  onChangeReason,
  onClose,
  onAssign,
}) => (
  <Modal
    isOpen={Boolean(assignTarget)}
    onClose={onClose}
    title="직급 부여 및 업무 권한 위임"
    maxWidth="md"
    footer={
      <div className="flex items-center justify-end gap-2 w-full">
        <Button
          type="button"
          variant="ghost"
          size="default"
          onClick={onClose}
          disabled={submitting}
          className="rounded-xl text-sm font-semibold text-slate-600"
        >
          취소
        </Button>
        <Button
          type="button"
          variant="primary"
          size="default"
          onClick={onAssign}
          disabled={submitting}
          className="rounded-xl text-sm font-bold"
        >
          {submitting ? '처리 중...' : '직급 부여 완료'}
        </Button>
      </div>
    }
  >
    {assignTarget ? (
      <div className="p-6 space-y-4">
        <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
          <p>
            <strong className="text-slate-800">대상 직원:</strong>{' '}
            {assignTarget.name || assignTarget.email || assignTarget.user_id}
          </p>
          <p className="font-mono text-[11px] text-slate-400">User ID: {assignTarget.user_id}</p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700">부여할 직급 선택</label>
          <select
            className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            value={selectedRoleId}
            onChange={(e) => onChangeRoleId(e.target.value)}
          >
            <option value="">-- 직급 선택 (미배정 해제) --</option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name} {role.description ? `(${role.description})` : ''}
              </option>
            ))}
          </select>
        </div>

        {selectedRole ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs space-y-2">
            <p className="font-bold text-slate-900">포함된 세부 권한:</p>
            <div className="flex flex-wrap gap-1">
              {listEnabledPermissionLabels(selectedRole.permissions, scopedCapIds).map((item) => (
                <span
                  key={item.key}
                  title={item.key}
                  className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-800"
                >
                  ✓ {item.label}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <div>
          <label className="block text-xs font-bold text-slate-700">
            위임 및 부여 사유 (감사 로그용)
          </label>
          <Input
            type="text"
            inputSize="md"
            value={assignReason}
            onChange={(e) => onChangeReason(e.target.value)}
            placeholder="예: 2026 하반기 매장 관리자 지정"
            className="mt-1.5 rounded-xl text-sm"
          />
        </div>
      </div>
    ) : null}
  </Modal>
);

export interface MemberRoleRevokeModalProps {
  revokeTarget: DynamicMemberRow | null;
  submitting: boolean;
  onClose: () => void;
  onRevoke: () => void;
}

export const MemberRoleRevokeModal: React.FC<MemberRoleRevokeModalProps> = ({
  revokeTarget,
  submitting,
  onClose,
  onRevoke,
}) => (
  <Modal
    isOpen={Boolean(revokeTarget)}
    onClose={onClose}
    title="권한 회수 (기본 직원으로 전환)"
    description={
      revokeTarget ? `대상: ${revokeTarget.name || revokeTarget.email || revokeTarget.user_id}` : undefined
    }
    maxWidth="md"
    footer={
      <div className="flex items-center justify-end gap-2 w-full">
        <Button
          type="button"
          variant="ghost"
          size="default"
          onClick={onClose}
          disabled={submitting}
          className="rounded-xl text-sm font-semibold text-slate-600"
        >
          취소
        </Button>
        <Button
          type="button"
          variant="danger"
          size="default"
          onClick={onRevoke}
          disabled={submitting}
          className="rounded-xl text-sm font-bold"
        >
          {submitting ? '회수 처리 중...' : '권한 회수 및 세션 즉시 파기'}
        </Button>
      </div>
    }
  >
    <div className="p-6 space-y-4">
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">
        권한을 회수하면 해당 직원의 세션이 즉시 만료되며 기본 직원 권한으로 전환됩니다.
      </div>

      <p className="text-xs text-slate-500 leading-relaxed">
        DB 레벨에서 <code className="font-bold text-slate-700">token_version</code>이 즉시 증가하여,
        해당 직원이 보유 중이던 기존 JWT 토큰은 즉각 무효화(403 차단)됩니다.
      </p>
    </div>
  </Modal>
);

export interface MemberFeaturePermissionModalProps {
  featureTarget: DynamicMemberRow | null;
  featureSavingKey: string | null;
  setFeatureSavingKey: (key: string | null) => void;
  setFeatureTarget: (next: DynamicMemberRow | null) => void;
  setMembers: React.Dispatch<React.SetStateAction<DynamicMemberRow[]>>;
  setSuccessMessage: (msg: string | null) => void;
  setError: (msg: string | null) => void;
}

export const MemberFeaturePermissionModal: React.FC<MemberFeaturePermissionModalProps> = ({
  featureTarget,
  featureSavingKey,
  setFeatureSavingKey,
  setFeatureTarget,
  setMembers,
  setSuccessMessage,
  setError,
}) => (
  <Modal
    isOpen={Boolean(featureTarget)}
    onClose={() => setFeatureTarget(null)}
    title="직무 기능 권한 배정"
    description={
      featureTarget
        ? `대상: ${featureTarget.name || featureTarget.email} (직급과 무관하게 독립 부여)`
        : undefined
    }
    maxWidth="md"
    footer={
      <div className="flex justify-end w-full">
        <Button
          type="button"
          variant="primary"
          size="default"
          onClick={() => setFeatureTarget(null)}
          className="rounded-xl text-xs font-bold"
        >
          닫기
        </Button>
      </div>
    }
  >
    {featureTarget ? (
      <div className="p-6 space-y-2.5">
        {FEATURE_ASSIGNMENT_OPTIONS.map((feat) => {
          const isEnabled = Boolean(featureTarget.feature_permissions?.[feat.key]);
          const isBusy = featureSavingKey === feat.key;

          return (
            <label
              key={feat.key}
              className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                isEnabled
                  ? 'border-slate-400 bg-slate-50/50 shadow-2xs'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <input
                type="checkbox"
                checked={isEnabled}
                disabled={isBusy}
                onChange={async (e) => {
                  const checked = e.target.checked;
                  setFeatureSavingKey(feat.key);
                  try {
                    await grantMemberFeaturePermission(featureTarget.id, feat.key, checked);
                    const updated = {
                      ...featureTarget,
                      feature_permissions: {
                        ...(featureTarget.feature_permissions || {}),
                        [feat.key]: checked,
                      },
                    };
                    setFeatureTarget(updated);
                    setMembers((prev) =>
                      prev.map((m) => (m.id === featureTarget.id ? updated : m))
                    );
                    setSuccessMessage(
                      `'${feat.label}' 권한이 ${checked ? '부여' : '회수'}되었습니다.`
                    );
                  } catch (err) {
                    setError(err instanceof Error ? err.message : '권한 변경에 실패했습니다.');
                  } finally {
                    setFeatureSavingKey(null);
                  }
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-800 focus:ring-slate-900"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 flex items-center justify-between">
                  <span>{feat.label}</span>
                  {isBusy && <span className="text-[10px] text-slate-800 font-normal">저장 중...</span>}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{feat.desc}</p>
              </div>
            </label>
          );
        })}
      </div>
    ) : null}
  </Modal>
);
