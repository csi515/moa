import { lazy, Suspense, type FC } from 'react';
import { useApp } from '@/context/AppContext';
import { OnboardingResumeCard } from '@/shared/components/onboarding/OnboardingResumeCard';
import { usePianoOnboardingUi } from './hooks/usePianoOnboardingUi';

const OnboardingWizard = lazy(() =>
  import('@/shared/components/OnboardingWizard').then((m) => ({ default: m.OnboardingWizard }))
);

export const PianoOverlays: FC = () => {
  const { activeTab } = useApp();
  const {
    showOnboarding,
    showResumeCard,
    resumeStepLabel,
    handleOnboardingComplete,
    handleResumeContinue,
    handleResumeSkip,
  } = usePianoOnboardingUi();

  return (
    <>
      {showOnboarding && (
        <Suspense fallback={null}>
          <OnboardingWizard onComplete={handleOnboardingComplete} />
        </Suspense>
      )}
      {showResumeCard && activeTab === 'dashboard' && (
        <div className="px-4 pt-3 max-w-3xl mx-auto w-full">
          <OnboardingResumeCard
            stepLabel={resumeStepLabel}
            onContinue={handleResumeContinue}
            onSkip={handleResumeSkip}
          />
        </div>
      )}
    </>
  );
};
