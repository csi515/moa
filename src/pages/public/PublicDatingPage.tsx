import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Calendar, MapPin, Sparkles, Upload, Users } from 'lucide-react';
import { publicOrgService } from '@/core/public/services/publicOrgService';
import type { PublicOrgInfo } from '@/core/public/types';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { Money } from '@/shared/components/ui/Money';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { useAsyncLock } from '@/shared/hooks/useAsyncLock';
import { userFacingErrorMessage } from '@/shared/errors/userFacingError';
import { formatLocalDateTimeDisplay } from '@/shared/utils/localDate';
import { normalizeToE164 } from '@/shared/utils/phoneValidation';
import {
  DATING_VERIFY_DOC_ACCEPT,
  fetchPublicDatingEventsWithPolicy,
  submitPublicDatingApplication,
  uploadDatingVerifyDoc,
  validateDatingVerifyDocFile,
  type PublicDatingEventItem,
} from '@/industries/rotation_dating/services/publicDatingService';
import { PublicDatingParticipantBoard } from '@/industries/rotation_dating/ui/PublicDatingParticipantBoard';

export function PublicDatingPage() {
  const { code } = useParams<{ code: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [org, setOrg] = useState<PublicOrgInfo | null>(null);
  const [events, setEvents] = useState<PublicDatingEventItem[]>([]);
  const [docRetentionDays, setDocRetentionDays] = useState<number>(30);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState('');
  const { isLocked: submitting, runWithLock } = useAsyncLock();

  const [name, setName] = useState('');
  const [gender, setGender] = useState<'M' | 'F'>('M');
  const [birthYear, setBirthYear] = useState('1994');
  const [phone, setPhone] = useState('');
  const [contactId, setContactId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [blockedKeywords, setBlockedKeywords] = useState('');
  const [verifyFile, setVerifyFile] = useState<File | null>(null);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);

  const uploadErrorFlag = searchParams.get('uploadError') === '1';

  const loadOrgAndEvents = useCallback(async () => {
    if (!code) {
      setErrorMsg('올바르지 않은 접근 링크입니다.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const found = await publicOrgService.getOrganizationByCode(code);
      if (!found) {
        setErrorMsg('해당 공개 코드의 사업장을 찾을 수 없습니다.');
        return;
      }
      setOrg(found);
      const { events: evRows, docRetentionDays: retention } = await fetchPublicDatingEventsWithPolicy(found.id);
      setEvents(evRows);
      setDocRetentionDays(retention);
      const firstRecruiting = evRows.find((e) => e.status === 'recruiting');
      if (firstRecruiting) setSelectedEventId(firstRecruiting.id);
    } catch (err) {
      setErrorMsg(userFacingErrorMessage(err, '모집 정보를 불러오지 못했습니다.'));
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void loadOrgAndEvents();
  }, [loadOrgAndEvents]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!org || !selectedEventId) return;
    if (!agreedPrivacy) {
      setSubmitError('개인정보 및 증빙 자료 보존·자동 파기 정책에 동의해 주세요.');
      return;
    }
    const year = Number(birthYear);
    if (!Number.isFinite(year) || year < 1950 || year > 2010) {
      setSubmitError('출생연도를 올바르게 입력해 주세요 (1950~2010).');
      return;
    }
    const phoneNorm = normalizeToE164(phone);
    if (!phoneNorm.isValid) {
      setSubmitError('올바른 휴대폰 번호를 입력해 주세요 (예: 010-1234-5678).');
      return;
    }
    if (verifyFile) {
      const fileErr = validateDatingVerifyDocFile(verifyFile);
      if (fileErr) {
        setSubmitError(fileErr);
        return;
      }
    }
    await runWithLock(async () => {
      setSubmitError(null);
      try {
        const keywords = blockedKeywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean);
        const res = await submitPublicDatingApplication({
          organizationId: org.id,
          eventId: selectedEventId,
          name,
          gender,
          birthYear: year,
          phone: phoneNorm.nationalDigits,
          contactId,
          jobTitle,
          companyName,
          blockedKeywords: keywords,
        });
        if (!res.success || !res.access_token) {
          setSubmitError(
            res.error === 'ALREADY_APPLIED'
              ? '이미 해당 회차에 신청하셨습니다.'
              : res.error === 'BLACKLISTED_CUSTOMER'
                ? '참가 제한 대상자로 신청이 불가합니다. 운영자에게 문의해 주세요.'
                : res.error === 'EVENT_NOT_RECRUITING'
                  ? '현재 신청 모집 중인 회차가 아닙니다.'
                  : '신청 접수에 실패했습니다. 입력 내용을 확인해 주세요.'
          );
          return;
        }
        if (verifyFile) {
          try {
            await uploadDatingVerifyDoc(res.access_token, verifyFile);
          } catch {
            setSearchParams({ token: res.access_token, uploadError: '1' });
            return;
          }
        }
        setSearchParams({ token: res.access_token });
      } catch (err) {
        setSubmitError(userFacingErrorMessage(err, '신청 제출 중 오류가 발생했습니다.'));
      }
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 py-10 max-w-lg mx-auto">
        <PageListSkeleton rows={4} />
      </div>
    );
  }

  if (errorMsg || !org) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 py-12 max-w-lg mx-auto space-y-4">
        <AlertBanner variant="error" title="페이지를 열 수 없습니다">
          {errorMsg ?? '오류'}
        </AlertBanner>
        <Button className="w-full min-h-[44px]" variant="secondary" onClick={() => void loadOrgAndEvents()}>
          다시 시도
        </Button>
      </div>
    );
  }

  if (token) {
    return (
      <div className="min-h-screen bg-slate-50">
        <PublicDatingParticipantBoard
          accessToken={token}
          orgName={org.name}
          onBackToList={() => setSearchParams({})}
          initialUploadWarning={uploadErrorFlag}
        />
      </div>
    );
  }

  const recruitingEvents = events.filter((e) => e.status === 'recruiting');

  return (
    <div className="min-h-screen bg-slate-50 p-4 pb-12">
      <div className="max-w-lg mx-auto space-y-5">
        <header className="text-center space-y-1 pt-2">
          <div className="inline-flex items-center gap-1.5 text-rose-600 text-xs font-semibold">
            <Sparkles className="w-4 h-4" />
            <span>{org.name}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">로테이션 소개팅 신청</h1>
          <p className="text-sm text-slate-500">별도 앱 설치 없이 간편하게 신청하고 실시간으로 참여하세요.</p>
        </header>

        {recruitingEvents.length === 0 ? (
          <EmptyState
            icon={<Calendar className="w-8 h-8" />}
            title="현재 모집 중인 회차가 없습니다"
            description="다음 회차 오픈을 기다려 주세요."
          />
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700">1. 참가 회차 선택</div>
              {recruitingEvents.map((ev) => {
                const isSelected = selectedEventId === ev.id;
                const maleLeft = Math.max(0, ev.max_male - ev.male_confirmed);
                const femaleLeft = Math.max(0, ev.max_female - ev.female_confirmed);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEventId(ev.id)}
                    className={`w-full text-left rounded-2xl border p-4 bg-white space-y-1.5 min-h-[44px] transition-colors ${
                      isSelected ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{ev.title}</span>
                      <StatusBadge status={isSelected ? 'success' : 'info'} size="sm">
                        {isSelected ? '선택됨' : '모집 중'}
                      </StatusBadge>
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatLocalDateTimeDisplay(ev.event_date)}
                      </span>
                      {ev.venue_region && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {ev.venue_region}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        잔여 남 {maleLeft} / 여 {femaleLeft}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-800 pt-0.5">
                      참가비 <Money amount={ev.price} />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-700">2. 신청 정보 입력</div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">이름</label>
                  <Input className="min-h-[44px]" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">성별</label>
                  <Select className="min-h-[44px]" value={gender} onChange={(e) => setGender(e.target.value === 'F' ? 'F' : 'M')}>
                    <option value="M">남성</option>
                    <option value="F">여성</option>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">출생연도</label>
                  <Input
                    className="min-h-[44px]"
                    type="number"
                    min={1950}
                    max={2010}
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">휴대폰 번호</label>
                  <Input
                    className="min-h-[44px]"
                    type="tel"
                    placeholder="010-1234-5678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  매칭 공개 시 전달할 연락처 (카카오 ID·오픈채팅·번호)
                </label>
                <Input
                  className="min-h-[44px]"
                  value={contactId}
                  onChange={(e) => setContactId(e.target.value)}
                  placeholder="공개 시각 이전에는 절대 노출되지 않습니다."
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">직업</label>
                  <Input className="min-h-[44px]" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="예: 개발자" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">직장명 (지인 회피용)</label>
                  <Input className="min-h-[44px]" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="예: 모아랩스" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  만나기 어려운 지인 키워드 (쉼표로 구분, 선택)
                </label>
                <Input
                  className="min-h-[44px]"
                  value={blockedKeywords}
                  onChange={(e) => setBlockedKeywords(e.target.value)}
                  placeholder="예: 홍길동, 전직장명"
                />
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Upload className="w-3.5 h-3.5" />
                  <span>본인·직장 확인 서류 첨부 (선택, 나중에도 제출 가능)</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  주민등록번호 뒷자리·사번 등 민감 정보는 <strong>가리고 올려주세요.</strong> 명함, 사원증(민감 번호 제외), 뒷자리를 가린 재직증명서를 권장합니다. (JPG/PNG/WebP/PDF, 최대 10MB)
                </p>
                <label className="flex items-center justify-center min-h-[44px] px-3 rounded-xl border border-dashed border-slate-300 bg-white text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-50">
                  <input
                    type="file"
                    accept={DATING_VERIFY_DOC_ACCEPT}
                    className="sr-only"
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      if (!picked) {
                        setVerifyFile(null);
                        return;
                      }
                      const err = validateDatingVerifyDocFile(picked);
                      if (err) {
                        setSubmitError(err);
                        setVerifyFile(null);
                        e.target.value = '';
                        return;
                      }
                      setSubmitError(null);
                      setVerifyFile(picked);
                    }}
                  />
                  {verifyFile ? `선택됨: ${verifyFile.name}` : '파일 선택하기'}
                </label>
              </div>
              <label className="flex items-start gap-2.5 text-xs text-slate-600 pt-1 min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedPrivacy}
                  onChange={(e) => setAgreedPrivacy(e.target.checked)}
                  className="mt-0.5 h-5 w-5 accent-slate-900 shrink-0"
                />
                <span>
                  개인정보 수집·이용 및 본인 확인 서류의 <strong>행사 종료 후 자동 파기 정책(보존 기간 {docRetentionDays}일)</strong>에 동의합니다.
                </span>
              </label>
            </div>

            {submitError && (
              <AlertBanner variant="error">{submitError}</AlertBanner>
            )}

            <Button type="submit" variant="primary" className="w-full min-h-[48px] text-base font-semibold" disabled={submitting}>
              {submitting ? '접수 중...' : '참가 신청하기'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export default PublicDatingPage;
