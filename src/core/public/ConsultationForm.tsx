import { showToast } from '@/shared/feedback/uiFeedback';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock } from 'lucide-react';
import type { ConsultationSubmission } from '@/core/public/types';
import { publicOrgService, type PublicOperatingHour } from './services/publicOrgService';
import { Button, Textarea } from '@/shared/components/ui';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { formatPhoneNumber } from '@/shared/components/ui/SmartInput';
import { formatIsoDateLocal, todayIsoLocal } from '@/shared/utils/localDate';

interface ConsultationFormProps {
  organizationId: string;
  isConsultationMode: boolean;
  /** false면 성공 화면만 보여줄 때 폼을 숨긴다 (기존 showConsultForm && !consultSubmitted) */
  showForm: boolean;
  submitted: boolean;
  onSubmitted: () => void;
  onCloseSuccess: () => void;
}

const DEFAULT_OPEN_TIME = '10:00';
const DEFAULT_CLOSE_TIME = '19:30';
const SLOT_INTERVAL_MINUTES = 30;
const CONSULTATION_DAYS_AHEAD = 14;

function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function formatMinutesToHHmm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function buildHalfHourSlots(openTime: string, closeTime: string): string[] {
  const startMin = parseTimeToMinutes(openTime);
  const endMin = parseTimeToMinutes(closeTime);
  if (endMin <= startMin) return [];

  const slots: string[] = [];
  // 마지막 슬롯은 마감 시간 30분 전까지 허용
  for (let m = startMin; m + SLOT_INTERVAL_MINUTES <= endMin; m += SLOT_INTERVAL_MINUTES) {
    slots.push(formatMinutesToHHmm(m));
  }
  return slots;
}

function formatDateButtonLabel(isoDate: string): { short: string; weekday: string; isToday: boolean } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const weekday = dateObj.toLocaleDateString('ko-KR', { weekday: 'short' });
  const today = todayIsoLocal();
  return {
    short: `${m}/${d}`,
    weekday,
    isToday: isoDate === today,
  };
}

export function ConsultationForm({
  organizationId,
  isConsultationMode,
  showForm,
  submitted,
  onSubmitted,
  onCloseSuccess,
}: ConsultationFormProps) {
  const [consultForm, setConsultForm] = useState<ConsultationSubmission>({
    contact_name: '',
    contact_phone: '',
    message: '',
    preferred_time: '',
  });
  const [studentName, setStudentName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [operatingHours, setOperatingHours] = useState<PublicOperatingHour[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);

  const todayIso = todayIsoLocal();
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [selectedTime, setSelectedTime] = useState<string>('');

  const loadAvailability = useCallback(async (signal?: AbortSignal) => {
    try {
      setLoadingSlots(true);
      const [booked, hours] = await Promise.all([
        publicOrgService.getBookedConsultationSlots(organizationId, signal),
        publicOrgService.getOrganizationOperatingHours(organizationId, signal),
      ]);
      if (signal?.aborted) return;
      setBookedSlots(booked);
      setOperatingHours(hours);
    } finally {
      if (!signal?.aborted) {
        setLoadingSlots(false);
      }
    }
  }, [organizationId]);

  useEffect(() => {
    const controller = new AbortController();
    loadAvailability(controller.signal);
    return () => controller.abort();
  }, [loadAvailability]);

  const dateOptions = useMemo(() => {
    const [y, m, d] = todayIso.split('-').map(Number);
    const list: string[] = [];
    for (let i = 0; i < CONSULTATION_DAYS_AHEAD; i += 1) {
      list.push(formatIsoDateLocal(new Date(y, m - 1, d + i)));
    }
    return list;
  }, [todayIso]);

  const hoursByDayOfWeek = useMemo(() => {
    const map = new Map<number, PublicOperatingHour>();
    operatingHours.forEach((h) => map.set(h.day_of_week, h));
    return map;
  }, [operatingHours]);

  const bookedSet = useMemo(() => new Set(bookedSlots), [bookedSlots]);

  const selectedDayOfWeek = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d).getDay();
  }, [selectedDate]);

  const dayOperatingHour = hoursByDayOfWeek.get(selectedDayOfWeek);
  const isClosedDay = Boolean(dayOperatingHour?.is_closed);

  const timeSlots = useMemo(() => {
    if (isClosedDay) return [];
    const open = dayOperatingHour?.open_time?.slice(0, 5) || DEFAULT_OPEN_TIME;
    const close = dayOperatingHour?.close_time?.slice(0, 5) || DEFAULT_CLOSE_TIME;
    return buildHalfHourSlots(open, close);
  }, [dayOperatingHour, isClosedDay]);

  const nowMinutesToday = useMemo(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }, []);

  const isSlotPast = useCallback(
    (dateIso: string, hhmm: string) => {
      if (dateIso !== todayIso) return false;
      return parseTimeToMinutes(hhmm) <= nowMinutesToday;
    },
    [todayIso, nowMinutesToday]
  );

  const availableTimeSlots = useMemo(() => {
    return timeSlots.filter((hhmm) => !isSlotPast(selectedDate, hhmm));
  }, [timeSlots, selectedDate, isSlotPast]);

  const handleSelectDate = (dateIso: string) => {
    setSelectedDate(dateIso);
    setSelectedTime('');
  };

  const handleConsultSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!selectedDate || !selectedTime) {
      showToast('희망 상담 날짜와 시간을 선택해 주세요', 'warning');
      return;
    }

    const slotKey = `${selectedDate} ${selectedTime}`;
    if (bookedSet.has(slotKey)) {
      showToast('이미 예약된 시간입니다. 다른 시간을 선택해 주세요.', 'warning');
      setSelectedTime('');
      return;
    }

    setSubmitting(true);

    try {
      const messageParts = [
        studentName.trim() ? `학생: ${studentName.trim()}` : '',
        consultForm.message.trim(),
      ].filter(Boolean);
      await publicOrgService.submitConsultation(organizationId, {
        ...consultForm,
        preferred_time: slotKey,
        message: messageParts.join('\n') || consultForm.message,
      });
      setBookedSlots((prev) => (prev.includes(slotKey) ? prev : [...prev, slotKey]));
      onSubmitted();
      setConsultForm({
        contact_name: '',
        contact_phone: '',
        message: '',
        preferred_time: '',
      });
      setStudentName('');
      setSelectedTime('');
    } catch (err) {
      showToast.error(err, '상담 신청에 실패했습니다');
      // 동시 신청 충돌 가능성이 있으므로 최신 예약 현황 재조회
      await loadAvailability();
      setSelectedTime('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {showForm && !submitted && (
        <section className="bg-white rounded-2xl shadow-xs border border-slate-200 p-5 sm:p-6">
          <h2 className="text-xl font-bold text-slate-900 mb-2">
            {isConsultationMode ? '상담 신청' : '상담 신청'}
          </h2>
          <p className="text-sm text-slate-600 mb-6">
            원하시는 날짜와 시간을 선택하면 다른 분과 겹치지 않게 예약이 접수됩니다
          </p>
          <form onSubmit={handleConsultSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                신청자 이름 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={consultForm.contact_name}
                onChange={(e) => setConsultForm({ ...consultForm, contact_name: e.target.value })}
                className="w-full px-4 py-3 min-h-[44px] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                placeholder="이름"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                연락처 <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={consultForm.contact_phone}
                onChange={(e) => setConsultForm({ ...consultForm, contact_phone: formatPhoneNumber(e.target.value) })}
                className="w-full px-4 py-3 min-h-[44px] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                placeholder="010-0000-0000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                수강 희망자 이름 (선택)
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full px-4 py-3 min-h-[44px] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                placeholder="본인 또는 자녀 이름"
              />
            </div>

            {/* 희망 날짜 선택 */}
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
                <Calendar className="w-4 h-4 text-slate-500" />
                희망 날짜 <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
                {dateOptions.map((dateIso) => {
                  const { short, weekday, isToday } = formatDateButtonLabel(dateIso);
                  const [y, m, d] = dateIso.split('-').map(Number);
                  const dow = new Date(y, m - 1, d).getDay();
                  const closed = Boolean(hoursByDayOfWeek.get(dow)?.is_closed);
                  const isSelected = selectedDate === dateIso;

                  return (
                    <button
                      key={dateIso}
                      type="button"
                      disabled={closed}
                      onClick={() => handleSelectDate(dateIso)}
                      className={`shrink-0 min-w-[68px] min-h-[54px] px-3 py-2 rounded-xl border text-center transition-colors ${
                        closed
                          ? 'bg-slate-50 border-slate-200 text-slate-300 cursor-not-allowed'
                          : isSelected
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-[11px] font-medium opacity-80">
                        {isToday ? '오늘' : weekday}
                      </div>
                      <div className="text-sm font-bold tabular-nums">{short}</div>
                      {closed && <div className="text-[10px]">휴무</div>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 희망 시간 슬롯 (30분 단위) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  <Clock className="w-4 h-4 text-slate-500" />
                  희망 시간 (30분 단위) <span className="text-red-500">*</span>
                </label>
                {selectedTime && (
                  <span className="text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-full tabular-nums">
                    선택: {selectedDate} {selectedTime}
                  </span>
                )}
              </div>

              {loadingSlots ? (
                <PageListSkeleton rows={2} />
              ) : isClosedDay ? (
                <div className="py-4 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500 text-center">
                  선택한 날짜는 휴무일입니다. 다른 날짜를 선택해 주세요.
                </div>
              ) : availableTimeSlots.length === 0 ? (
                <div className="py-4 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500 text-center">
                  오늘 예약 가능한 시간이 모두 마감되었습니다. 내일 이후 날짜를 선택해 주세요.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {availableTimeSlots.map((hhmm) => {
                    const slotKey = `${selectedDate} ${hhmm}`;
                    const isBooked = bookedSet.has(slotKey);
                    const disabled = isBooked;
                    const isSelected = selectedTime === hhmm;

                    return (
                      <button
                        key={hhmm}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedTime(hhmm)}
                        className={`min-h-[44px] px-2 py-2 rounded-xl border text-sm font-semibold tabular-nums transition-colors flex flex-col items-center justify-center ${
                          disabled
                            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                            : isSelected
                              ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <span className={isBooked ? 'line-through' : ''}>{hhmm}</span>
                        {isBooked && (
                          <span className="text-[10px] font-medium text-slate-400 leading-tight">
                            신청마감
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">상담 내용</label>
              <Textarea
                value={consultForm.message}
                onChange={(e) => setConsultForm({ ...consultForm, message: e.target.value })}
                rows={3}
                placeholder="상담하고 싶은 내용을 적어 주세요"
              />
            </div>
            <Button
              variant="primary"
              type="submit"
              disabled={submitting || !selectedTime}
              className="w-full min-h-[48px] text-sm font-bold"
            >
              {submitting ? '신청 중...' : '상담 신청'}
            </Button>
          </form>
        </section>
      )}

      {submitted && (
        <section className="bg-green-50 border border-green-200 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-white" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">상담 신청이 완료되었습니다</h3>
          <p className="text-slate-700 mb-6">담당자가 확인 후 빠른 시일 내에 연락드리겠습니다</p>
          <button
            type="button"
            onClick={onCloseSuccess}
            className="min-h-[44px] px-6 py-2.5 bg-white text-green-600 border border-green-600 rounded-lg font-medium hover:bg-green-50 transition-colors"
          >
            {isConsultationMode ? '추가 상담 신청하기' : '닫기'}
          </button>
        </section>
      )}
    </>
  );
}
