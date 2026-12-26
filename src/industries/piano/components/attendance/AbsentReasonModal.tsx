import React, { useState, useEffect } from 'react';
import type { Student } from '@/types/customer';
import { Check } from 'lucide-react';
import { useTerminology } from '@/core/terminology';
import { Modal, Button, Input } from '@/shared/components/ui';
import { formatBirthDateWithAge } from '@/shared/utils/localDate';

interface AbsentReasonModalProps {
  isOpen: boolean;
  student: Student | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

const COMMON_REASONS = [
  '감기 / 병원 진료',
  '학교 시험 / 방과후 수업',
  '가족 행사 / 여행',
  '개인 사정 / 기타',
  '무단 결석 / 연락 안됨'
];

export const AbsentReasonModal: React.FC<AbsentReasonModalProps> = ({
  isOpen,
  student,
  onClose,
  onConfirm
}) => {
  const { t } = useTerminology();
  const customerWord = t('customer.singular', '원생');

  const [selectedReason, setSelectedReason] = useState(COMMON_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset state when opening/closing or target changes
  useEffect(() => {
    if (isOpen) {
      setSelectedReason(COMMON_REASONS[0]);
      setCustomReason('');
      setIsSubmitting(false);
    }
  }, [isOpen, student]);

  if (!isOpen || !student) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    const finalReason = customReason.trim() || selectedReason;
    onConfirm(finalReason);
  };

  const studentSub = [student.school, formatBirthDateWithAge(student.birthDate)].filter(Boolean).join(' · ');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="결석 사유 입력"
      description={studentSub ? `${student.name} ${customerWord} (${studentSub})` : `${student.name} ${customerWord}`}
      maxWidth="md"
      intent="form"
      dirty={Boolean(customReason.trim())}
    >
        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              자주 쓰는 결석 사유 선택
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {COMMON_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    setSelectedReason(reason);
                    setCustomReason('');
                  }}
                  className={`p-2.5 min-h-[44px] rounded-xl text-left text-xs font-semibold border transition-all cursor-pointer flex items-center justify-between ${
                    selectedReason === reason && !customReason
                      ? 'bg-rose-50 border-rose-300 text-rose-800 ring-1 ring-rose-400'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{reason}</span>
                  {selectedReason === reason && !customReason && (
                    <Check className="w-3.5 h-3.5 text-rose-600" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              직접 입력 (선택 사항)
            </label>
            <Input
              type="text"
              placeholder="직접 사유 입력 시 여기에 작성..."
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              className="bg-slate-50 min-h-[44px]"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 min-h-[44px]"
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={isSubmitting}
              className="flex-1 min-h-[44px]"
            >
              {isSubmitting ? '처리 중...' : '결석 처리 완료'}
            </Button>
          </div>
        </form>
    </Modal>
  );
};
