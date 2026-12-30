import React from 'react';
import type { Teacher } from '@/types/teacher';
import { Modal } from '@/shared/components/ui/Modal';
import { AlertBanner, Button, PageListSkeleton, Select } from '@/shared/components/ui';
import { CurrencyInput } from '@/shared/components/CurrencyInput';

export type TeacherPayMode = 'hourly' | 'attendance' | 'work_hours' | 'monthly' | 'none';

export interface TeacherFormState {
  name: string;
  phone: string;
  email: string;
  hireDate: string;
  specialty: string;
  status: 'active' | 'inactive';
  color: string;
  payType: TeacherPayMode;
  hourlyRate: number;
  salary: number;
}

export interface TeacherFormModalProps {
  isOpen: boolean;
  isEditing: boolean;
  staffLabel: string;
  canManageAccounts: boolean;
  formData: TeacherFormState;
  usesUnitRate: (payType: TeacherPayMode) => boolean;
  rateUnitLabel: (payType: TeacherPayMode) => string;
  onChange: (next: TeacherFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

const TEACHER_COLOR_SWATCHES = ['#4f46e5', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4'] as const;

export const TeacherFormModal: React.FC<TeacherFormModalProps> = ({
  isOpen,
  isEditing,
  staffLabel,
  canManageAccounts,
  formData,
  usesUnitRate,
  rateUnitLabel,
  onChange,
  onClose,
  onSubmit,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={isEditing ? `${staffLabel} 정보 수정` : `신규 ${staffLabel} 등록`}
    maxWidth="md"
    footer={
      <div className="flex justify-end gap-2 w-full">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
        >
          취소
        </button>
        <button
          type="submit"
          form="teacher-form"
          className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
        >
          저장
        </button>
      </div>
    }
  >
    <form id="teacher-form" onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4">
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          선생님 성명 <span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          required
          placeholder="예: 김선경"
          value={formData.name}
          onChange={(e) => onChange({ ...formData, name: e.target.value })}
          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">연락처</label>
          <input
            type="tel"
            required
            placeholder="010-0000-0000"
            value={formData.phone}
            onChange={(e) => onChange({ ...formData, phone: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">입사일자</label>
          <input
            type="date"
            required
            value={formData.hireDate}
            onChange={(e) => onChange({ ...formData, hireDate: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          이메일 {canManageAccounts && <span className="text-slate-400 font-normal">(연락용 · 계정 연결은 초대 코드로)</span>}
        </label>
        <input
          type="email"
          placeholder="예: name@example.com"
          value={formData.email}
          onChange={(e) => onChange({ ...formData, email: e.target.value })}
          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">전공 및 전문 분야</label>
        <input
          type="text"
          placeholder="예: 피아노과 학사 / 반주법, 유아 음악 전문"
          value={formData.specialty}
          onChange={(e) => onChange({ ...formData, specialty: e.target.value })}
          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
        />
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
        수납·재무 관리는 사업주 전용이며, 담당 수업과 기본 정보만 관리할 수 있습니다.
      </p>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">정산 방식</label>
          <Select
            value={formData.payType}
            onChange={(e) =>
              onChange({
                ...formData,
                payType: e.target.value as TeacherPayMode,
              })
            }
            className="bg-white font-bold text-xs"
          >
            <option value="hourly">수업 실적 (수업 횟수 × 회당 지급액)</option>
            <option value="attendance">출근 횟수 (출근 × 1회 지급액)</option>
            <option value="work_hours">근무 시간 (시간 × 시간당 지급액)</option>
            <option value="monthly">월급 (월 고정)</option>
            <option value="none">정산 안 함</option>
          </Select>
        </div>
        {usesUnitRate(formData.payType) && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              지급 기준 ({rateUnitLabel(formData.payType)})
            </label>
            <CurrencyInput
              value={formData.hourlyRate}
              onChange={(v) => onChange({ ...formData, hourlyRate: v })}
            />
            {(formData.payType === 'attendance' || formData.payType === 'work_hours') && (
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                강사 출근·근무시간은 아직 자동 집계되지 않습니다. 매월 정산 화면에서 실적을 직접 입력합니다.
              </p>
            )}
          </div>
        )}
        {formData.payType === 'monthly' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              지급 기준 (원 / 월)
            </label>
            <CurrencyInput
              value={formData.salary}
              onChange={(v) => onChange({ ...formData, salary: v })}
            />
          </div>
        )}
        <p className="text-[11px] text-slate-500 leading-relaxed">
          학원 장부(지출 · 강사료/정산)에서 월별 실적을 확인하고 지출 등록을 진행합니다.
        </p>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">대표 색상</label>
        <div className="flex gap-2">
          {TEACHER_COLOR_SWATCHES.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => onChange({ ...formData, color: c })}
              className={`w-7 h-7 rounded-xl border-2 transition-transform cursor-pointer ${
                formData.color === c ? 'scale-110 border-slate-900' : 'border-transparent'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
    </form>
  </Modal>
);

export interface TeacherInviteEmailModalProps {
  target: Teacher | null;
  staffLabel: string;
  emailInput: string;
  onChangeEmail: (next: string) => void;
  onClose: () => void;
  onInvalidEmail: () => void;
  onSubmitInvite: (teacher: Teacher, email: string) => void;
}

export const TeacherInviteEmailModal: React.FC<TeacherInviteEmailModalProps> = ({
  target,
  staffLabel,
  emailInput,
  onChangeEmail,
  onClose,
  onInvalidEmail,
  onSubmitInvite,
}) => (
  <Modal
    isOpen={Boolean(target)}
    onClose={onClose}
    title={`${target?.name ?? ''} ${staffLabel} 계정 초대`}
    maxWidth="sm"
    footer={
      <div className="flex items-center justify-end gap-2 w-full">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
        >
          취소
        </button>
        <button
          type="submit"
          form="staff-invite-email-form"
          className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
        >
          초대 코드 발급
        </button>
      </div>
    }
  >
    <form
      id="staff-invite-email-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!target) return;
        const trimmed = emailInput.trim();
        if (!trimmed || !trimmed.includes('@')) {
          onInvalidEmail();
          return;
        }
        onSubmitInvite(target, trimmed);
      }}
      className="p-4 sm:p-5 space-y-3"
    >
      <p className="text-xs text-slate-600 leading-relaxed">
        이메일 주소를 입력하면 해당 {staffLabel} 정보에 저장하고 즉시 1회용 초대 코드를 발급합니다.
      </p>
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          초대할 이메일 <span className="text-rose-500">*</span>
        </label>
        <input
          type="email"
          required
          autoFocus
          value={emailInput}
          onChange={(e) => onChangeEmail(e.target.value)}
          placeholder="teacher@academy.com"
          className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none min-h-[44px]"
        />
      </div>
    </form>
  </Modal>
);

export interface TeacherInviteRoleOption {
  id: string;
  name: string;
}

export interface TeacherInviteRoleModalProps {
  target: Teacher | null;
  staffLabel: string;
  roles: readonly TeacherInviteRoleOption[];
  selectedRoleId: string;
  isLoadingRoles: boolean;
  rolesError: boolean;
  isSubmitting: boolean;
  onChangeRole: (roleId: string) => void;
  onRetryRoles: () => void;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * 교직원(강사) 초대 시 부여할 직급(organization_roles)을 명시적으로 선택해 1회용 초대 코드를 발급하는 모달.
 */
export const TeacherInviteRoleModal: React.FC<TeacherInviteRoleModalProps> = ({
  target,
  staffLabel,
  roles,
  selectedRoleId,
  isLoadingRoles,
  rolesError,
  isSubmitting,
  onChangeRole,
  onRetryRoles,
  onClose,
  onConfirm,
}) => (
  <Modal
    isOpen={Boolean(target)}
    onClose={onClose}
    title={`${target?.name ?? ''} ${staffLabel} 초대 직급 선택`}
    description="초대를 수락하는 계정에 부여할 사업장 직급을 선택하세요."
    maxWidth="sm"
    footer={
      <div className="flex items-center justify-end gap-2 w-full">
        <Button type="button" variant="secondary" size="md" onClick={onClose}>
          취소
        </Button>
        <Button
          type="button"
          variant="primary"
          size="md"
          disabled={isSubmitting || isLoadingRoles || !selectedRoleId}
          isLoading={isSubmitting}
          onClick={onConfirm}
        >
          초대 코드 발급
        </Button>
      </div>
    }
  >
    <div className="p-4 sm:p-5 space-y-3">
      {rolesError && (
        <AlertBanner variant="error">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>직급 목록을 가져오지 못했습니다.</span>
            <Button type="button" variant="outline" size="sm" onClick={onRetryRoles}>
              다시 시도
            </Button>
          </div>
        </AlertBanner>
      )}
      <div>
        <label htmlFor="teacher-invite-role-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
          부여할 직급 (organization_roles) <span className="text-rose-500">*</span>
        </label>
        {isLoadingRoles ? (
          <PageListSkeleton rows={1} message="직급 목록" />
        ) : (
          <Select
            id="teacher-invite-role-select"
            selectSize="md"
            value={selectedRoleId}
            disabled={roles.length === 0}
            onChange={(e) => onChangeRole(e.target.value)}
            aria-label="초대 직급 선택"
            className="bg-white font-semibold"
          >
            {roles.length === 0 ? (
              <option value="">등록된 직급 없음</option>
            ) : (
              roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))
            )}
          </Select>
        )}
      </div>
      <p className="text-[11px] text-slate-500 leading-relaxed">
        선택한 직급의 권한 범위(수납·재무 열람 제한 등)가 1회용 초대 토큰에 안전하게 연결됩니다.
      </p>
    </div>
  </Modal>
);
