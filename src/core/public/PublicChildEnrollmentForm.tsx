import { FormEvent, useState } from 'react';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  BirthDateInput,
  Button,
  Input,
  Select,
  StatusBadge,
  Textarea,
} from '@/shared/components/ui';
import { formatPhoneNumber } from '@/shared/components/ui/SmartInput';
import { calculateFullAge, formatAgeBadge } from '@/shared/utils/localDate';
import { publicOrgService } from './services/publicOrgService';
import {
  serializeChildEnrollmentMessage,
  type PublicChildEnrollmentPayload,
} from './childEnrollmentPayload';

interface PublicChildEnrollmentFormProps {
  organizationId: string;
  placeLabel?: string;
}

const INITIAL_FORM: PublicChildEnrollmentPayload = {
  studentName: '',
  birthDate: '',
  gender: '',
  school: '',
  studentPhone: '',
  parentName: '',
  relationship: '어머니',
  parentPhone: '',
  parentEmail: '',
  address: '',
  preferredTime: '',
  notes: '',
};

export function PublicChildEnrollmentForm({
  organizationId,
  placeLabel = '학원',
}: PublicChildEnrollmentFormProps) {
  const [form, setForm] = useState<PublicChildEnrollmentPayload>(INITIAL_FORM);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedStudentName, setSubmittedStudentName] = useState<string | null>(null);

  const ageBadge = formatAgeBadge(form.birthDate);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!form.studentName.trim()) {
      showToast('자녀(원생) 이름을 입력해 주세요.', 'warning');
      return;
    }
    if (form.birthDate?.trim() && calculateFullAge(form.birthDate) === null) {
      showToast('올바른 생년월일(YYYY-MM-DD)을 입력해 주세요.', 'warning');
      return;
    }
    if (!form.parentName.trim()) {
      showToast('보호자 성함을 입력해 주세요.', 'warning');
      return;
    }
    const cleanPhone = form.parentPhone.replace(/\D/g, '');
    if (cleanPhone.length < 9) {
      showToast('올바른 보호자 연락처를 입력해 주세요.', 'warning');
      return;
    }
    if (!agreed) {
      showToast('개인정보 수집·이용에 동의해 주세요.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const message = serializeChildEnrollmentMessage(form);
      await publicOrgService.submitConsultation(organizationId, {
        contact_name: form.parentName.trim(),
        contact_phone: form.parentPhone.trim(),
        // 희망 수업 시간은 JSON 페이로드에 포함되며 상담 예약 슬롯 중복 체크 대상에서 제외한다
        preferred_time: '',
        message,
      });
      setSubmittedStudentName(form.studentName.trim());
      setForm(INITIAL_FORM);
      setAgreed(false);
    } catch (err) {
      showToast.error(err, '인적사항 전송에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedStudentName) {
    return (
      <section className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 sm:p-8 text-center space-y-4">
        <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-xl font-bold text-slate-900">
          {submittedStudentName} 원생의 인적사항이 {placeLabel}으로 전송되었습니다
        </h3>
        <p className="text-sm text-slate-700">
          {placeLabel}에서 확인 후 원생 등록 및 수업 시간표 배정을 도와드리겠습니다.
        </p>
        <div className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setSubmittedStudentName(null)}
          >
            추가 등록하기
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-2xl shadow-xs border border-slate-200 p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-slate-700" />
          입학(원생) 인적사항 등록
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          상담이 끝난 후 {placeLabel} 등록에 필요한 자녀·보호자 인적사항을 입력해 보내주세요.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. 자녀 정보 */}
        <div className="space-y-3 pt-1">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-1.5">
            자녀(원생) 정보
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                자녀 이름 <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                required
                value={form.studentName}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                placeholder="예: 김민준"
                className="min-h-[44px]"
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
                value={form.birthDate || ''}
                onChange={(birthDate) => setForm({ ...form, birthDate })}
                showHint={false}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">성별</label>
              <Select
                value={form.gender || ''}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as 'M' | 'F' | '' })
                }
                className="min-h-[44px]"
              >
                <option value="">선택 안 함</option>
                <option value="M">남</option>
                <option value="F">여</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">학교 (선택)</label>
              <Input
                type="text"
                value={form.school || ''}
                onChange={(e) => setForm({ ...form, school: e.target.value })}
                placeholder="예: 서울초등학교"
                className="min-h-[44px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                자녀 연락처 (선택 · 휴대폰이 있는 경우)
              </label>
              <Input
                type="tel"
                inputMode="tel"
                value={form.studentPhone || ''}
                onChange={(e) =>
                  setForm({ ...form, studentPhone: formatPhoneNumber(e.target.value) })
                }
                placeholder="010-0000-0000"
                className="min-h-[44px]"
              />
            </div>
          </div>
        </div>

        {/* 2. 보호자 정보 */}
        <div className="space-y-3 pt-1">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-1.5">
            보호자 정보
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                보호자 성함 <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                required
                value={form.parentName}
                onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                placeholder="예: 김철수"
                className="min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">관계</label>
              <Select
                value={form.relationship || '어머니'}
                onChange={(e) => setForm({ ...form, relationship: e.target.value })}
                className="min-h-[44px]"
              >
                <option value="어머니">어머니</option>
                <option value="아버지">아버지</option>
                <option value="조부모">조부모</option>
                <option value="기타">기타 보호자</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                보호자 연락처 <span className="text-rose-500">*</span>
              </label>
              <Input
                type="tel"
                inputMode="tel"
                required
                value={form.parentPhone}
                onChange={(e) =>
                  setForm({ ...form, parentPhone: formatPhoneNumber(e.target.value) })
                }
                placeholder="010-0000-0000"
                className="min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                이메일 (선택)
              </label>
              <Input
                type="email"
                value={form.parentEmail || ''}
                onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
                placeholder="parent@example.com"
                className="min-h-[44px]"
              />
            </div>
          </div>
        </div>

        {/* 3. 수강 및 전달 사항 */}
        <div className="space-y-3 pt-1">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-1.5">
            수강 및 전달 사항
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                희망 수업 요일 · 시간 (선택)
              </label>
              <Input
                type="text"
                value={form.preferredTime || ''}
                onChange={(e) => setForm({ ...form, preferredTime: e.target.value })}
                placeholder="예: 월·수 오후 3시"
                className="min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                주소 (선택)
              </label>
              <Input
                type="text"
                value={form.address || ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="동·호수 등 간략 주소"
                className="min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              특이사항 · 기존 피아노 경험 (선택)
            </label>
            <Textarea
              rows={3}
              value={form.notes || ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="알레르기, 주의사항, 기존에 배운 교재(예: 바이엘) 등을 적어 주세요."
            />
          </div>
        </div>

        {/* 개인정보 동의 */}
        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
          />
          <span className="text-xs text-slate-700 leading-relaxed">
            원생 등록 및 수업 안내를 위해 입력한 인적사항을 {placeLabel}에 전달·수집하는 것에 동의합니다. (필수)
          </span>
        </label>

        <Button
          type="submit"
          variant="primary"
          disabled={submitting}
          className="w-full min-h-[48px] text-sm font-bold"
        >
          {submitting ? '전송 중...' : `${placeLabel}으로 인적사항 보내기`}
        </Button>
      </form>
    </section>
  );
}
