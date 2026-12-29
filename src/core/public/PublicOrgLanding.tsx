import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, 
  MapPin, 
  Phone, 
  Clock, 
  MessageSquare,
  ArrowLeft,
  QrCode,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { appBrand } from '@/core/brand';
import { LoadingScreen } from '@/shared/components/LoadingScreen';
import { getIndustryLabel } from '@/core/industry/types';
import { usePublicOrganization } from './usePublicOrganization';
import { ConsultationForm } from './ConsultationForm';
import { PublicChildEnrollmentForm } from './PublicChildEnrollmentForm';
import { PublicBookingSection } from './PublicBookingSection';
import { SegmentedControl } from '@/shared/components/ui';

interface PublicOrgLandingProps {
  code: string;
  /** consultation: QR 전용 — 슬롯·신청 중심 UI */
  mode?: 'default' | 'consultation';
}

export function PublicOrgLanding({ code, mode = 'default' }: PublicOrgLandingProps) {
  const navigate = useNavigate();
  const isConsultationMode = mode === 'consultation';
  const { org, loading, error, isAuthenticated, placeLabel } =
    usePublicOrganization(code);

  const [showQR, setShowQR] = useState(false);
  const [consultTab, setConsultTab] = useState<'consult' | 'enroll'>('consult');
  const [showConsultForm, setShowConsultForm] = useState(mode === 'consultation');
  const [consultSubmitted, setConsultSubmitted] = useState(false);
  const consultSectionRef = useRef<HTMLDivElement>(null);
  const displayPlaceLabel = placeLabel === '사업장' ? '학원' : placeLabel;

  if (loading) {
    return <LoadingScreen message="조직 정보 준비 중" />;
  }

  if (error || !org) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-xl border border-slate-100 p-8 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">조직을 찾을 수 없습니다</h2>
          <p className="text-slate-600 mb-6">{error || '입력하신 코드가 올바르지 않습니다'}</p>
          <button
            onClick={() => navigate('/')}
            className="w-full py-3 bg-slate-900 text-white rounded-xl font-medium hover:bg-slate-800 transition-colors"
          >
            홈으로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  const currentUrl = window.location.origin + `/c/${org.public_code}`;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <button
            onClick={() => navigate(isConsultationMode ? `/c/${code}` : '/')}
            aria-label="뒤로 가기"
            className="flex items-center justify-center sm:justify-start gap-2 text-slate-600 hover:text-slate-900 transition-colors min-w-[44px] min-h-[44px] -ml-2 px-2 rounded-lg"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">뒤로 가기</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            {isConsultationMode ? (
              <span className="font-bold text-sm sm:text-base text-slate-900 truncate">
                {org.name}의 상담 신청
              </span>
            ) : (
              <>
                <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5 text-white" />
                </div>
                <span className="font-medium text-slate-900">{appBrand.shortName}</span>
              </>
            )}
          </div>
        </div>
      </header>

      <main className={`max-w-2xl mx-auto px-4 ${isConsultationMode ? 'py-4 sm:py-6 space-y-4' : 'py-8 space-y-6'}`}>
        {!isConsultationMode && (
          <section className="bg-white rounded-2xl shadow-xs border border-slate-200 p-6 sm:p-8">
            <div className="flex items-start gap-4 mb-4">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl flex items-center justify-center flex-shrink-0">
                <Building2 className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-1">{org.name}</h1>
                <p className="text-sm text-slate-600 inline-flex items-center gap-2 flex-wrap">
                  <span className="px-3 py-1 bg-slate-100 text-slate-800 rounded-full text-xs font-medium">
                    {getIndustryLabel(org.industry_type)}
                  </span>
                  <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-mono">
                    {org.public_code}
                  </span>
                </p>
              </div>
            </div>

            {org.description && (
              <p className="text-slate-700 mb-6 leading-relaxed">{org.description}</p>
            )}

            <dl className="space-y-3">
              {org.address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <dt className="text-sm font-medium text-slate-500">주소</dt>
                    <dd className="text-slate-900">{org.address}</dd>
                  </div>
                </div>
              )}
              {org.phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <dt className="text-sm font-medium text-slate-500">전화</dt>
                    <dd className="text-slate-900">
                      <a href={`tel:${org.phone}`} className="hover:text-slate-900 transition-colors">
                        {org.phone}
                      </a>
                    </dd>
                  </div>
                </div>
              )}
              {org.business_hours && (
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <dt className="text-sm font-medium text-slate-500">운영 시간</dt>
                    <dd className="text-slate-900 whitespace-pre-line">{org.business_hours}</dd>
                  </div>
                </div>
              )}
            </dl>
          </section>
        )}

        {!isConsultationMode && (
          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">상담 및 방문 문의</h2>
              <p className="text-sm text-slate-600 mt-1">
                로그인 없이 {displayPlaceLabel} 상담·입학 인적사항을 간편하게 남길 수 있습니다.
              </p>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setShowConsultForm(true);
                  setConsultSubmitted(false);
                  requestAnimationFrame(() => {
                    consultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  });
                }}
                className="w-full py-4 bg-slate-900 text-white rounded-xl font-semibold text-lg hover:bg-slate-800 transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2 min-h-[44px]"
              >
                <MessageSquare className="w-6 h-6" />
                상담 문의하기
              </button>
            </div>
          </section>
        )}

        {isConsultationMode && (
          <SegmentedControl
            value={consultTab}
            onChange={(next) => setConsultTab(next as 'consult' | 'enroll')}
            options={[
              { value: 'consult', label: '상담 신청' },
              { value: 'enroll', label: '입학 인적사항 등록' },
            ]}
            fullWidth
            aria-label="상담 또는 입학 인적사항 등록 선택"
          />
        )}

        {!isConsultationMode && (
          <PublicBookingSection
            organizationId={org.id}
            isConsultationMode={isConsultationMode}
            isAuthenticated={isAuthenticated}
          />
        )}

        {isConsultationMode && consultTab === 'enroll' && (
          <PublicChildEnrollmentForm
            organizationId={org.id}
            placeLabel={displayPlaceLabel}
          />
        )}

        {(!isConsultationMode || consultTab === 'consult') && (showConsultForm || consultSubmitted) && (
          <div ref={consultSectionRef} className="scroll-mt-20">
            <ConsultationForm
              organizationId={org.id}
              isConsultationMode={isConsultationMode}
              showForm={showConsultForm}
              submitted={consultSubmitted}
              onSubmitted={() => setConsultSubmitted(true)}
              onCloseSuccess={() => {
                setConsultSubmitted(false);
                if (!isConsultationMode) {
                  setShowConsultForm(false);
                }
              }}
            />
          </div>
        )}

        {!isConsultationMode && (
          <section className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8">
            <div className="text-center">
              <button
                onClick={() => setShowQR(!showQR)}
                className="inline-flex items-center gap-2 text-slate-800 hover:text-slate-900 font-medium min-h-[44px]"
              >
                <QrCode className="w-5 h-5" />
                {showQR ? 'QR 코드 숨기기' : 'QR 코드 보기'}
              </button>
              
              {showQR && (
                <div className="mt-6 inline-block p-4 bg-white rounded-2xl border-2 border-slate-200">
                  <QRCodeSVG value={currentUrl} size={200} level="H" includeMargin />
                  <p className="text-xs text-slate-500 mt-3">QR 코드를 스캔하여 접속하세요</p>
                </div>
              )}
            </div>
          </section>
        )}

        {isConsultationMode && (
          <section className="text-center">
            <button
              type="button"
              onClick={() => navigate(`/c/${code}`)}
              className="text-sm font-bold text-slate-500 hover:text-slate-900 min-h-[44px]"
            >
              {displayPlaceLabel} 소개 페이지로 이동
            </button>
          </section>
        )}

        {isConsultationMode ? (
          <footer className="text-center text-xs text-slate-400 py-2">
            <p>{org.name}</p>
          </footer>
        ) : (
          <footer className="text-center text-xs text-slate-500 py-4 space-y-1">
            <p>Powered by {appBrand.fullName}</p>
            <p className="text-slate-400">
              {appBrand.acronym} — {appBrand.acronymMeaning}
            </p>
            <p className="text-slate-400">{appBrand.tagline}</p>
          </footer>
        )}
      </main>
    </div>
  );
}
