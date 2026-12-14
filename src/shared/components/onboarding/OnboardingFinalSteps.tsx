import React from 'react';
import { Home, MessageSquareText, UserPlus } from 'lucide-react';

export interface OnboardingConsultationStepProps {
  consultationDays: number[];
  setConsultationDays: React.Dispatch<React.SetStateAction<number[]>>;
  consultationStartTime: string;
  setConsultationStartTime: (val: string) => void;
  consultationEndTime: string;
  setConsultationEndTime: (val: string) => void;
  consultationSlotMinutes: number;
  setConsultationSlotMinutes: (val: number) => void;
  isSavingConsultation: boolean;
  onSaveConsultation: () => void;
  onSkip: () => void;
  footerNav: (opts: {
    onNext: () => void;
    nextLabel: string;
    secondaryLabel?: string;
    onSecondary?: () => void;
  }) => React.ReactNode;
}

const WEEK_DAYS: ReadonlyArray<{ d: number; label: string; isWeekend?: boolean }> = [
  { d: 1, label: '월' },
  { d: 2, label: '화' },
  { d: 3, label: '수' },
  { d: 4, label: '목' },
  { d: 5, label: '금' },
  { d: 6, label: '토', isWeekend: true },
  { d: 0, label: '일', isWeekend: true },
];

export const OnboardingConsultationStep: React.FC<OnboardingConsultationStepProps> = ({
  consultationDays,
  setConsultationDays,
  consultationStartTime,
  setConsultationStartTime,
  consultationEndTime,
  setConsultationEndTime,
  consultationSlotMinutes,
  setConsultationSlotMinutes,
  isSavingConsultation,
  onSaveConsultation,
  onSkip,
  footerNav,
}) => (
  <div className="p-6 space-y-5">
    <div className="space-y-1">
      <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
        <MessageSquareText className="w-4 h-4 text-slate-800" />
        학부모 상담 예약 가능 시간 설정
      </h4>
      <p className="text-xs text-slate-500 leading-relaxed">
        신규 원생 학부모가 예약할 수 있는 요일과 시간대를 설정합니다. 언제든 설정 메뉴에서 수정할 수 있습니다.
      </p>
    </div>

    {/* 빠른 프리셋 버튼 */}
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-semibold text-slate-400">빠른 설정:</span>
      <button
        type="button"
        onClick={() => {
          setConsultationDays([1, 2, 3, 4, 5]);
          setConsultationStartTime('14:00');
          setConsultationEndTime('19:00');
        }}
        className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
      >
        평일 오후 (14~19시)
      </button>
      <button
        type="button"
        onClick={() => {
          setConsultationDays([1, 2, 3, 4, 5]);
          setConsultationStartTime('16:00');
          setConsultationEndTime('21:00');
        }}
        className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
      >
        평일 저녁 (16~21시)
      </button>
      <button
        type="button"
        onClick={() => {
          setConsultationDays((prev) => (prev.includes(6) ? prev : [...prev, 6]));
        }}
        className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition"
      >
        + 토요일 포함
      </button>
    </div>

    {/* 요일 선택 토글 바 */}
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-2">
        상담 가능 요일 선택
      </label>
      <div className="flex items-center gap-1.5">
        {WEEK_DAYS.map(({ d, label, isWeekend }) => {
          const active = consultationDays.includes(d);
          return (
            <button
              key={d}
              type="button"
              onClick={() =>
                setConsultationDays((prev) =>
                  prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
                )
              }
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition min-h-[44px] border ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                  : isWeekend
                    ? 'bg-slate-50 text-slate-400 border-slate-200 hover:border-slate-300'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>

    {/* 시간대 및 1회 상담 소요 시간 */}
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">시작 시간</label>
        <input
          type="time"
          value={consultationStartTime}
          onChange={(e) => setConsultationStartTime(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 font-medium min-h-[44px]"
        />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">종료 시간</label>
        <input
          type="time"
          value={consultationEndTime}
          onChange={(e) => setConsultationEndTime(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 font-medium min-h-[44px]"
        />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">1회 상담 소요 시간</label>
        <select
          value={consultationSlotMinutes}
          onChange={(e) => setConsultationSlotMinutes(Number(e.target.value))}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 font-medium min-h-[44px]"
        >
          <option value={15}>15분</option>
          <option value={20}>20분</option>
          <option value={30}>30분 (표준)</option>
          <option value={45}>45분</option>
          <option value={60}>60분 (1시간)</option>
        </select>
      </div>
    </div>

    {/* 안내 박스 */}
    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-1">
      <p className="text-[11px] text-slate-900 font-medium leading-relaxed">
        💡 저장 시 학부모 전용 온라인 상담 신청 링크 및 QR 코드가 자동으로 활성화됩니다.
      </p>
    </div>

    {footerNav({
      onNext: onSaveConsultation,
      nextLabel: isSavingConsultation ? '저장 중...' : '상담 시간 저장',
      secondaryLabel: '건너뛰기 (나중에)',
      onSecondary: onSkip,
    })}
  </div>
);

export interface OnboardingCompleteStepProps {
  onFinishToStudents: () => void;
  onFinishToHome: () => void;
  onPrev: () => void;
}

export const OnboardingCompleteStep: React.FC<OnboardingCompleteStepProps> = ({
  onFinishToStudents,
  onFinishToHome,
  onPrev,
}) => (
  <div className="p-6 space-y-5 text-center">
    <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto">
      <UserPlus className="w-8 h-8 text-emerald-600" />
    </div>
    <div>
      <h3 className="font-bold text-lg text-slate-900">초기 설정이 준비되었습니다</h3>
      <p className="text-sm text-slate-500 mt-2 leading-relaxed">
        이제 첫 학생을 등록하고 운영을 시작해 보세요. 강의실·정규 반은 설정·수업 메뉴에서
        추가할 수 있습니다.
      </p>
    </div>
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onFinishToStudents}
        className="w-full py-3 text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl min-h-[44px]"
      >
        첫 학생 등록하기
      </button>
      <button
        type="button"
        onClick={onFinishToHome}
        className="w-full py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl min-h-[44px] inline-flex items-center justify-center gap-1.5"
      >
        <Home className="w-4 h-4" />
        홈으로
      </button>
    </div>
    <button
      type="button"
      onClick={onPrev}
      className="text-xs text-slate-400 hover:text-slate-600 min-h-[44px]"
    >
      이전 단계로
    </button>
  </div>
);
