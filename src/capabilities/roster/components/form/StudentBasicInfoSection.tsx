import React from 'react';
import { User, Calendar } from 'lucide-react';
import type { StudentFormData } from './studentFormTypes';
import { useModuleLabels } from '@/core/labels';
import { usePermissions } from '@/core/auth/usePermissions';
import { showSchoolFields, showGradeField } from '@/core/students/levelOptions';
import {
  BirthDateInput,
  FormField,
  FORM_CONTROL_CLASS,
  FORM_CONTROL_ERROR_CLASS,
  Input,
  Select,
  StatusBadge,
} from '@/shared/components/ui';
import { formatAgeBadge } from '@/shared/utils/localDate';
import { STUDENT_FORM_FIELD_IDS } from './studentFormValidation';
import { formatSmartPhoneInput } from './studentSmartInputHelpers';

interface Props {
  formData: StudentFormData;
  onChange: (patch: Partial<StudentFormData>) => void;
  nameError?: string;
  showSchoolFields?: boolean;
  /**
   * 렌더링 모드:
   * - 'all' (기본): 이름 + 상세 신상정보 전체
   * - 'name-only': 필수 성명만 렌더링 (점진적 공개의 상단 필수 영역)
   * - 'details-only': 등록일, 생년월일, 성별, 학교, 학년 등 상세 영역만 렌더링
   */
  mode?: 'all' | 'name-only' | 'details-only';
}

export const StudentBasicInfoSection: React.FC<Props> = ({
  formData,
  onChange,
  nameError,
  showSchoolFields: _showSchoolProp,
  mode = 'all',
}) => {
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const customerLabel = labels.customer.singular;
  const showSchool = showSchoolFields(industry);
  const showGrade = showGradeField(industry);
  const ageBadge = formatAgeBadge(formData.birthDate);

  // 1. 이름만 렌더링 (컴팩트 필수 모드)
  if (mode === 'name-only') {
    return (
      <section>
        <FormField
          label={`${customerLabel} 이름`}
          htmlFor={STUDENT_FORM_FIELD_IDS.name}
          required
          error={nameError}
        >
          <Input
            id={STUDENT_FORM_FIELD_IDS.name}
            type="text"
            value={formData.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder={`예: 김모아 (${customerLabel} 성명)`}
            autoComplete="name"
            className={`${nameError ? FORM_CONTROL_ERROR_CLASS : FORM_CONTROL_CLASS} font-semibold`}
            autoFocus
          />
        </FormField>
      </section>
    );
  }

  const detailsGrid = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">등록일</label>
        <Input
          type="date"
          value={formData.joinDate}
          onChange={(e) => onChange({ joinDate: e.target.value })}
          className="bg-slate-50 min-h-[44px]"
        />
      </div>
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-semibold text-slate-700">생년월일</label>
          {ageBadge && (
            <StatusBadge status="info" size="sm" pill>
              {ageBadge}
            </StatusBadge>
          )}
        </div>
        <BirthDateInput
          value={formData.birthDate}
          onChange={(birthDate) => onChange({ birthDate })}
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">성별</label>
        <Select
          value={formData.gender}
          onChange={(e) => onChange({ gender: e.target.value as StudentFormData['gender'] })}
          className="bg-slate-50 min-h-[44px]"
        >
          <option value="">선택 안 함</option>
          <option value="M">남</option>
          <option value="F">여</option>
        </Select>
      </div>
      {showSchool && (
        <>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">학교</label>
            <Input
              type="text"
              placeholder="예: 서울초등학교"
              value={formData.school}
              onChange={(e) => onChange({ school: e.target.value })}
              className="bg-slate-50 min-h-[44px]"
            />
          </div>
          {showGrade && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">학년</label>
              <Input
                type="text"
                placeholder="예: 3학년"
                value={formData.grade}
                onChange={(e) => onChange({ grade: e.target.value })}
                className="bg-slate-50 min-h-[44px]"
              />
            </div>
          )}
        </>
      )}
      <div className={showSchool ? 'sm:col-span-2' : undefined}>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          본인 연락처 <span className="text-slate-400 font-normal text-[11px]">휴대폰이 있는 경우만 입력</span>
        </label>
        <Input
          type="tel"
          inputMode="tel"
          value={formData.phone}
          onChange={(e) => onChange({ phone: formatSmartPhoneInput(e.target.value) })}
          placeholder="010-0000-0000"
          autoComplete="tel"
          className="bg-slate-50 min-h-[44px]"
        />
      </div>
    </div>
  );

  // 2. 상세 신상정보만 렌더링 (등록일/생년월일/성별/학교/학년)
  if (mode === 'details-only') {
    return (
      <section className="space-y-3">
        <h5 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-700" /> 학적 및 신상 정보
        </h5>
        {detailsGrid}
      </section>
    );
  }

  // 3. 전체 렌더링 ('all' - 레거시 호환 및 단일 폼 모드)
  return (
    <section className="space-y-3">
      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
        <User className="w-3.5 h-3.5 text-slate-800" />
        기본 인적 사항
      </h4>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField
          label={`${customerLabel} 이름`}
          htmlFor={STUDENT_FORM_FIELD_IDS.name}
          required
          error={nameError}
          className="sm:col-span-2"
        >
          <Input
            id={STUDENT_FORM_FIELD_IDS.name}
            type="text"
            value={formData.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder={`예: 김모아 (${customerLabel} 성명)`}
            autoComplete="name"
            className={`${nameError ? FORM_CONTROL_ERROR_CLASS : FORM_CONTROL_CLASS} font-semibold`}
            autoFocus
          />
        </FormField>
      </div>
      {detailsGrid}
    </section>
  );
};
