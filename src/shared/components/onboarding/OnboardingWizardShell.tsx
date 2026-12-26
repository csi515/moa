import React, { type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button, Modal, StepProgressBar } from '@/shared/components/ui';

export interface OnboardingWizardStep {
  num: number;
  label: string;
}

export interface OnboardingWizardShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  iconEmoji?: string;
  steps: readonly OnboardingWizardStep[];
  currentStep: number;
  onPrev?: () => void;
  dismissLabel?: string;
  footerAction: ReactNode;
  children: ReactNode;
}

/**
 * 다업종 공용 다단계 온보딩 마법사 셸 (공통 Modal + StepProgressBar + Button 푸터)
 */
export const OnboardingWizardShell: React.FC<OnboardingWizardShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  iconEmoji,
  steps,
  currentStep,
  onPrev,
  dismissLabel = '나중에 설정하기',
  footerAction,
  children,
}) => {
  const currentIndex = Math.max(
    0,
    steps.findIndex((s) => s.num === currentStep)
  );

  const footer = (
    <div className="flex items-center justify-between gap-3 w-full">
      {onPrev ? (
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={onPrev}
          leftIcon={<ArrowLeft className="w-4 h-4" />}
        >
          이전
        </Button>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700"
        >
          {dismissLabel}
        </Button>
      )}
      <div className="shrink-0">{footerAction}</div>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={iconEmoji ? `${iconEmoji} ${title}` : title}
      description={subtitle}
      maxWidth="2xl"
      footer={footer}
    >
      <StepProgressBar
        steps={steps.map((s) => ({ label: s.label, stepNumber: s.num }))}
        currentIndex={currentIndex}
      />
      <div className="p-5 sm:p-6 space-y-5">{children}</div>
    </Modal>
  );
};
