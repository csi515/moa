import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Music2 } from 'lucide-react';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import {
  PIANO_GENRE_PRESETS,
  toggleGenreSelection,
} from '../../helpers/studentWishlistHelpers';
import { usePermissions } from '@/core/auth/usePermissions';
import { getIndustryPlugin } from '@/core/industry/registry';
import { getStorageAdapter, STORAGE_KEYS } from '@/services/adapters';
import { useModuleLabels } from '@/core/labels';
import { getStudentLevelLabel, getStudentLevelOptions } from '@/core/students/levelOptions';
import { AccordionTrigger, Button, FORM_CONTROL_CLASS, Input, Select } from '@/shared/components/ui';
import { dayOfMonthFromIso } from '@/shared/utils/localDate';
import { formatCurrency } from '@/utils/formatters';
import type { ClassItem } from '@/types/classItem';
import type { Teacher } from '@/types/teacher';
import {
  rosterAdvancedSectionTitle,
  rosterFeeInfoHeading,
  rosterRegularFeeLabel,
} from './rosterFormCopy';
import type { StudentFormData } from './studentFormTypes';
import { enrollmentModeLabel } from './enrollmentFormCopy';
import {
  TUITION_STEP_AMOUNTS,
  TUITION_DISCOUNT_PRESETS,
  applyTuitionStep,
  applyTuitionDiscount,
  PAYMENT_DAY_PRESETS,
} from './studentSmartInputHelpers';
import { MicroGuideTooltip } from '@/shared/components/ui';

interface Props {
  formData: StudentFormData;
  teachers: Teacher[];
  classes: ClassItem[];
  students?: any[];
  showAdvanced: boolean;
  isEdit?: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<StudentFormData>) => void;
  currentStudentId?: string;
  fallbackTeacherName?: string;
}

export const StudentAdvancedSection: React.FC<Props> = ({
  formData,
  teachers,
  showAdvanced,
  isEdit = false,
  onToggle,
  onChange,
  fallbackTeacherName,
}) => {
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const levelLabel = getStudentLevelLabel(industry);
  const levelOptions = getStudentLevelOptions(industry);
  const usesTextbookStages = Boolean(getIndustryPlugin(industry).showsTextbooksLink);
  const textbookChoices = usesTextbookStages
    ? getStorageAdapter()
        .getItem<Array<{ id: string; title: string; isForSale?: boolean }>>(STORAGE_KEYS.TEXTBOOKS, [])
        .filter((t) => t.isForSale !== false && Boolean(t.title?.trim()))
    : [];
  const stageOptions: Array<{ id: string | null; label: string }> = usesTextbookStages
    ? textbookChoices.length > 0
      ? textbookChoices.map((t) => ({ id: t.id, label: t.title.trim() }))
      : levelOptions.map((l) => ({ id: null, label: l }))
    : levelOptions.map((l) => ({ id: null, label: l }));
  const [isCustomStage, setIsCustomStage] = useState(false);

  const sectionTitle = rosterAdvancedSectionTitle(industry);
  const feeInfoHeading = rosterFeeInfoHeading(industry);
  const regularFeeLabel = rosterRegularFeeLabel(industry);
  const hasWishlist = Boolean(
    (formData.preferredGenres && formData.preferredGenres.length > 0) ||
    formData.wishlistSongs?.trim()
  );
  const [showWishlist, setShowWishlist] = useState(hasWishlist);

  return (
    <section className="border border-slate-200/80 rounded-2xl bg-white overflow-hidden shadow-2xs">
      <AccordionTrigger
        isOpen={showAdvanced}
        onToggle={onToggle}
        icon={<BookOpen className="w-4 h-4 text-slate-800" />}
        title={sectionTitle}
        subtitle={`· ${levelLabel}, 담당 ${labels.staff.singular}, 시간표, ${regularFeeLabel}`}
      />

      {showAdvanced && (
        <div className="p-4 pt-0 border-t border-slate-100 space-y-4">
          <div className="pt-3">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              학습 및 수업 배치
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-semibold text-slate-500">
                    {levelLabel}
                  </label>
                  {usesTextbookStages && isCustomStage && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsCustomStage(false)}
                      className="min-h-0 h-auto px-1.5 py-0.5 text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      목록에서 선택
                    </Button>
                  )}
                </div>
                {usesTextbookStages && isCustomStage ? (
                  <Input
                    inputSize="md"
                    value={formData.level}
                    onChange={(e) =>
                      onChange({
                        level: e.target.value as StudentFormData['level'],
                        currentTextbookId: null,
                      })
                    }
                    placeholder="예: 자유곡, 콩쿠르 준비"
                    aria-label={levelLabel}
                  />
                ) : (
                  <Select
                    selectSize="md"
                    value={formData.level}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__CUSTOM__') {
                        setIsCustomStage(true);
                        onChange({ currentTextbookId: null });
                        return;
                      }
                      const matched = stageOptions.find((o) => o.label === val);
                      onChange({
                        level: val as StudentFormData['level'],
                        currentTextbookId: matched?.id ?? null,
                      });
                    }}
                    aria-label={levelLabel}
                  >
                    {formData.level &&
                      !stageOptions.some((o) => o.label === formData.level) && (
                        <option value={formData.level}>{formData.level}</option>
                      )}
                    {stageOptions.map((opt) => (
                      <option key={opt.id || opt.label} value={opt.label}>
                        {opt.label}
                      </option>
                    ))}
                    {usesTextbookStages && (
                      <option value="__CUSTOM__">+ 직접 입력...</option>
                    )}
                  </Select>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  담당 {labels.staff.singular}
                </label>
                <Select
                  selectSize="md"
                  value={formData.teacherId}
                  onChange={(e) => onChange({ teacherId: e.target.value })}
                  aria-label={`담당 ${labels.staff.singular}`}
                >
                  <option value="">선택</option>
                  {formData.teacherId && !teachers.some((t) => t.id === formData.teacherId) && (
                    <option value={formData.teacherId}>
                      {fallbackTeacherName || '기존 담당자'}
                    </option>
                  )}
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </div>

              {/* 피아노 맞춤: 관심 음악 장르 & 배우고 싶은 곡 (위시리스트 - 접이식 간소화) */}
              <div className="sm:col-span-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowWishlist((v) => !v)}
                  className="w-full min-h-0 py-1.5 px-2 rounded-xl flex items-center !justify-between text-left hover:bg-slate-50 cursor-pointer"
                  aria-expanded={showWishlist}
                >
                  <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                    <Music2 className="w-3.5 h-3.5 text-slate-700" />
                    <span>관심 음악 장르 & 배우고 싶은 곡 (선택)</span>
                    {hasWishlist && !showWishlist && (
                      <span className="text-[10px] font-medium text-slate-500">
                        · {(formData.preferredGenres || []).length}개 장르
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 shrink-0">
                    {showWishlist ? '접기' : '펼치기'}
                    {showWishlist ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </span>
                </Button>

                {showWishlist && (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {PIANO_GENRE_PRESETS.map((genre) => {
                        const isSelected = (formData.preferredGenres || []).includes(genre.label);
                        return (
                          <Button
                            key={genre.id}
                            type="button"
                            onClick={() => {
                              const nextGenres = toggleGenreSelection(formData.preferredGenres || [], genre.label);
                              onChange({ preferredGenres: nextGenres });
                            }}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                            }`}
                          >
                            {genre.emoji} {genre.label}
                          </Button>
                        );
                      })}
                    </div>
                    <div>
                      <Input
                        type="text"
                        value={formData.wishlistSongs || ''}
                        onChange={(e) => onChange({ wishlistSongs: e.target.value })}
                        placeholder="배우고 싶은 곡명 입력 (예: 인생의 회전목마, 작은 별 변주곡)"
                        className="w-full text-xs min-h-[40px] placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              {feeInfoHeading}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-500 mb-1.5 flex items-center">
                  <span>{enrollmentModeLabel(industry)}</span>
                  <MicroGuideTooltip guideKey="session_pass" />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: 'monthly' as const, label: '일반', hint: '매월 청구' },
                      { value: 'session_pass' as const, label: '회차권', hint: '출석 시 차감' },
                    ] as const
                  ).map((opt) => {
                    const active = formData.billingMode === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        variant={active ? 'primary' : 'outline'}
                        onClick={() => onChange({ billingMode: opt.value })}
                        className={`min-h-[52px] h-auto flex-col items-start px-3 py-2 text-left ${
                          active
                            ? ''
                            : 'text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <span className="block text-sm font-bold">{opt.label}</span>
                        <span
                          className={`block text-[10px] mt-0.5 font-normal ${
                            active ? 'text-slate-200' : 'text-slate-400'
                          }`}
                        >
                          {opt.hint}
                        </span>
                      </Button>
                    );
                  })}
                </div>
              </div>

              {formData.billingMode === 'monthly' ? (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1 flex items-center">
                      <span>{regularFeeLabel}</span>
                      <MicroGuideTooltip guideKey="regular_tuition" />
                    </label>
                    <CurrencyInput
                      value={formData.tuitionFee}
                      onChange={(val) => onChange({ tuitionFee: val })}
                    />
                    <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-400 font-bold shrink-0">간편 금액:</span>
                      {TUITION_STEP_AMOUNTS.map((step) => (
                      <Button
                          key={step.value}
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            const nextFee = applyTuitionStep(formData.tuitionFee, step.value);
                            onChange({ tuitionFee: nextFee });
                          }}
                          className="min-h-0 h-7 px-2 py-1 rounded-lg text-[10px] font-extrabold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:border-slate-300 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
                        >
                          {step.label}
                        </Button>
                      ))}
                      <span className="text-[10px] text-slate-400 font-bold ml-1 shrink-0">형제 할인:</span>
                      {TUITION_DISCOUNT_PRESETS.map((discount) => (
                        <Button
                          key={discount.value}
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            const nextFee = applyTuitionDiscount(formData.tuitionFee, discount.value);
                            onChange({ tuitionFee: nextFee });
                          }}
                          className="min-h-0 h-7 px-2 py-1 rounded-lg text-[10px] font-extrabold border border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100 hover:border-amber-300 transition-colors cursor-pointer shrink-0"
                        >
                          {discount.label}
                        </Button>
                      ))}
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => onChange({ tuitionFee: 0 })}
                        className="min-h-0 h-7 px-2 py-1 rounded-lg text-[10px] font-extrabold border border-slate-200 bg-slate-50 text-slate-400 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
                      >
                        초기화
                      </Button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1 flex items-center">
                      <span>납부일</span>
                      <MicroGuideTooltip guideKey="payment_day" />
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500 shrink-0">매월</span>
                      <Input
                        type="number"
                        min={1}
                        max={31}
                        inputMode="numeric"
                        value={formData.paymentDay ? String(formData.paymentDay) : ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            onChange({ paymentDay: 0 });
                            return;
                          }
                          const num = Number(raw);
                          if (!Number.isNaN(num)) {
                            onChange({ paymentDay: Math.min(31, Math.max(0, Math.trunc(num))) });
                          }
                        }}
                        onBlur={() => {
                          const clamped = Math.min(31, Math.max(1, formData.paymentDay || 10));
                          if (clamped !== formData.paymentDay) {
                            onChange({ paymentDay: clamped });
                          }
                        }}
                        placeholder="1~31"
                        className="bg-white min-h-[44px] tabular-nums"
                        aria-label="납부일"
                      />
                      <span className="text-xs font-semibold text-slate-500 shrink-0">일</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-400 font-bold">자주 쓰는 일자:</span>
                      {PAYMENT_DAY_PRESETS.map((day) => (
                        <Button
                          key={day}
                          type="button"
                          onClick={() => onChange({ paymentDay: day })}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border transition-colors cursor-pointer ${
                            formData.paymentDay === day
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {day}일
                        </Button>
                      ))}
                      {formData.joinDate && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            onChange({ paymentDay: dayOfMonthFromIso(formData.joinDate, formData.paymentDay) })
                          }
                          className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold border-blue-200 text-blue-700 hover:bg-blue-50"
                        >
                          등록일({dayOfMonthFromIso(formData.joinDate, formData.paymentDay)}일)
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* 신규 등록 시 첫 달 수강료 청구서 자동 생성 체크박스 */}
                  {!isEdit && (
                    <div className="sm:col-span-2 pt-1">
                      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer hover:bg-slate-50 transition-colors">
                        <input
                          type="checkbox"
                          checked={formData.autoCreateInvoice ?? true}
                          onChange={(e) => onChange({ autoCreateInvoice: e.target.checked })}
                          className="w-4 h-4 text-slate-800 rounded border-slate-300 focus:ring-slate-900 shrink-0"
                        />
                        <div className="text-xs">
                          <span className="font-bold text-slate-950 inline-flex items-center">
                            <span>첫 달 {regularFeeLabel} 청구서 자동 발행하기</span>
                            <MicroGuideTooltip guideKey="auto_invoice" />
                          </span>
                          <span className="block text-[11px] text-slate-800 mt-0.5">
                            등록 완료 시 당월 청구서({formatCurrency(Number(formData.tuitionFee || 0))})를 즉시 생성하여 바로 현장 결제할 수 있습니다.
                          </span>
                        </div>
                      </label>
                    </div>
                  )}
                </>
              ) : (
                <p className="sm:col-span-2 text-xs text-slate-500 rounded-xl bg-amber-50 border border-amber-100 px-3 py-2.5">
                  회차권 {labels.customer.singular}은 월 청구서가 자동 생성되지 않습니다. 출석 시 1회 차감됩니다.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
