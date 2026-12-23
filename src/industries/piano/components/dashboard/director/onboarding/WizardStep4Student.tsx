import React from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { BirthDateInput, Input, Select } from '@/shared/components/ui';
import { formatPhoneNumber } from '@/shared/components/ui/SmartInput';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { dayOfMonthFromIso, formatAgeBadge, todayIsoLocal } from '@/shared/utils/localDate';
import type { OnboardingStudentDraft } from '../directorOnboardingHelpers';
import type { Textbook } from '@/capabilities/commerce/textbookTypes';

interface WizardStep4StudentProps {
  student: OnboardingStudentDraft;
  setStudent: React.Dispatch<React.SetStateAction<OnboardingStudentDraft>>;
  textbooks: Textbook[];
  onOpenBulkImport: () => void;
}

export const WizardStep4Student: React.FC<WizardStep4StudentProps> = ({
  student,
  setStudent,
  textbooks,
  onOpenBulkImport,
}) => {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-between items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-slate-900 mb-1">
            4단계: 우리 학원의 첫 원생을 등록해 주세요
          </h3>
          <p className="text-[13px] text-slate-500">
            원생 이름과 학부모 연락처만 입력하면 3초 만에 기본 등록이 완료됩니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenBulkImport}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-bold cursor-pointer hover:bg-blue-100 shrink-0"
        >
          <FileSpreadsheet className="w-4 h-4 text-slate-800" />
          <span>기존 엑셀 복사 붙여넣기(Ctrl+V)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-[13px] font-bold text-slate-700 mb-1.5">
            원생 이름 *
          </label>
          <Input
            type="text"
            placeholder="예: 김민준"
            value={student.name}
            onChange={(e) => setStudent((prev) => ({ ...prev, name: e.target.value }))}
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[13px] font-bold text-slate-700">
              생년월일
            </label>
            {formatAgeBadge(student.birthDate) && (
              <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                {formatAgeBadge(student.birthDate)}
              </span>
            )}
          </div>
          <BirthDateInput
            value={student.birthDate}
            onChange={(birthDate) => setStudent((prev) => ({ ...prev, birthDate }))}
            showHint={false}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-[13px] font-bold text-slate-700 mb-1.5">
            학부모 연락처 *
          </label>
          <Input
            type="tel"
            placeholder="010-0000-0000"
            value={student.parentPhone}
            onChange={(e) =>
              setStudent((prev) => ({ ...prev, parentPhone: formatPhoneNumber(e.target.value) }))
            }
          />
        </div>
        <div>
          <label className="block text-[13px] font-bold text-slate-700 mb-1.5">
            학부모 성함 (선택)
          </label>
          <Input
            type="text"
            placeholder="예: 김철수"
            value={student.parentName}
            onChange={(e) => setStudent((prev) => ({ ...prev, parentName: e.target.value }))}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-[13px] font-bold text-slate-700 mb-1.5">
            사용 교재
          </label>
          <Select
            selectSize="md"
            value={student.courseSubject}
            onChange={(e) => setStudent((prev) => ({ ...prev, courseSubject: e.target.value }))}
            aria-label="사용 교재"
          >
            <option value="">미정 (나중에 선택)</option>
            {textbooks.map((tb) => (
              <option key={tb.id} value={tb.title}>
                {tb.title}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="block text-[13px] font-bold text-slate-700 mb-1.5">
            월 수강료
          </label>
          <CurrencyInput
            value={student.tuitionFee}
            onChange={(val) => setStudent((prev) => ({ ...prev, tuitionFee: val }))}
          />
        </div>
      </div>

      <div>
        <label className="block text-[13px] font-bold text-slate-700 mb-1.5">
          매월 수납일 (등록일 기준 자동 설정)
        </label>
        <Select
          selectSize="md"
          value={student.paymentDay ?? dayOfMonthFromIso(todayIsoLocal())}
          onChange={(e) => setStudent((prev) => ({ ...prev, paymentDay: Number(e.target.value) }))}
          aria-label="매월 수납일"
        >
          {Array.from({ length: 31 }, (_, idx) => idx + 1).map((d) => (
            <option key={d} value={d}>
              매월 {d}일 납부{d >= 29 ? ' (말일 자동 보정)' : ''}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
};
