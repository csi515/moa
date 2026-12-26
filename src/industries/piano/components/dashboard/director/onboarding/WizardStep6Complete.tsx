import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';
import { formatBirthDateWithAge } from '@/shared/utils/localDate';
import type {
  OnboardingOperatingHours,
  OnboardingStudentDraft,
  OnboardingTimetablePlacement,
} from '../directorOnboardingHelpers';
import type { AcademyRoom } from '@/core/organizations/settingsTypes';
import type { Textbook } from '@/capabilities/commerce/textbookTypes';

interface WizardStep6CompleteProps {
  hours: OnboardingOperatingHours;
  rooms: AcademyRoom[];
  textbooks: Textbook[];
  student: OnboardingStudentDraft;
  placement: OnboardingTimetablePlacement;
  onOpenBulkImport: () => void;
}

export const WizardStep6Complete: React.FC<WizardStep6CompleteProps> = ({
  hours,
  rooms,
  textbooks,
  student,
  placement,
  onOpenBulkImport,
}) => {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    try {
      confetti({
        particleCount: 55,
        spread: 70,
        origin: { y: 0.6 },
        zIndex: 80,
      });
    } catch {
      // ignore non-browser canvas errors
    }
  }, []);

  return (
    <div className="text-center py-3 flex flex-col items-center gap-3.5">
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 22 }}
        className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center"
      >
        <CheckCircle2 className="w-8 h-8" />
      </motion.div>

      <div>
        <span className="text-xs text-blue-600 font-bold tracking-wider">
          설정 완료
        </span>
        <h3 className="text-xl font-extrabold text-slate-900 mt-1 mb-1.5">
          축하합니다! 우리 학원 기본 세팅이 끝났습니다
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
          운영 시간표와 첫 원생 배치가 완료되었습니다. 이제 메인 대시보드에서 오늘 등원 출결 체크와 원비 수납을 편리하게 시작해 보세요!
        </p>
      </div>

      <div className="w-full max-w-md bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-[13px] flex flex-col gap-2">
        <div className="flex justify-between gap-2">
          <span className="text-slate-500 shrink-0">운영 시간:</span>
          <strong className="text-slate-900 text-right">
            {hours.operatingDays.join(', ')} {hours.startTime}~{hours.endTime} ({hours.lessonDurationMinutes}분 레슨)
          </strong>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500 shrink-0">강의실:</span>
          <strong className="text-slate-900 text-right">
            {rooms.length}개 ({rooms.map((r) => r.name).join(', ')})
          </strong>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500 shrink-0">등록된 교재:</span>
          <strong className="text-slate-900">{textbooks.length}종</strong>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500 shrink-0">첫 원생:</span>
          <strong className="text-slate-900 text-right">
            {student.name} ({[formatBirthDateWithAge(student.birthDate), formatCurrency(student.tuitionFee ?? 0)].filter(Boolean).join(', ')})
          </strong>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500 shrink-0">첫 수업 배치:</span>
          <strong className="text-blue-600 text-right">
            매주 {(placement.daysOfWeek || [placement.dayOfWeek]).map((d) => `${d} ${placement.dayTimes?.[d] || placement.startTime}`).join(', ')}
          </strong>
        </div>
      </div>

      {/* 온보딩 직후 기존 원생 엑셀 대량 등록 연결 배너 */}
      <div className="w-full max-w-md bg-gradient-to-br from-blue-50 to-slate-50 border border-blue-200 rounded-2xl p-4 text-left flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-extrabold text-slate-900">
            기존 원생 명단(엑셀)이 있으신가요?
          </p>
          <p className="text-xs text-blue-700 mt-1">
            엑셀 파일이나 표를 복사해 한 번에 50명 이상 등록하고 시간표에 배정하세요.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={onOpenBulkImport}
          className="whitespace-nowrap shrink-0"
        >
          엑셀 대량 등록 →
        </Button>
      </div>
    </div>
  );
};
