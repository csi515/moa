import React, { type ReactNode } from 'react';
import { X, ArrowLeft } from 'lucide-react';
import { Modal } from '@/shared/components/ui/Modal';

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
 * 다업종 공용 다단계 온보딩 마법사 셸 (Modal + 그라데이션 헤더 + 스텝 프로그레스 바 + 이전/다음 푸터)
 */
export const OnboardingWizardShell: React.FC<OnboardingWizardShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  iconEmoji = '✨',
  steps,
  currentStep,
  onPrev,
  dismissLabel = '나중에 설정하기',
  footerAction,
  children,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="2xl"
      hideHeader={true}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        {/* 상단 헤더 */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid #e2e8f0',
            background: 'linear-gradient(to right, #4f46e5, #6366f1)',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '24px' }}>{iconEmoji}</span>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
                {title}
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#e0e7ff' }}>
                {subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            title="닫기"
            style={{
              border: 'none',
              background: 'rgba(255, 255, 255, 0.15)',
              borderRadius: '8px',
              padding: '6px',
              color: '#ffffff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 스텝 프로그레스 바 */}
        <div
          style={{
            background: '#f8fafc',
            padding: '12px 24px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          {steps.map((s) => {
            const isCurrent = currentStep === s.num;
            const isPassed = currentStep > s.num;
            return (
              <div
                key={s.num}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  fontWeight: isCurrent ? 700 : 500,
                  color: isCurrent ? '#4f46e5' : isPassed ? '#10b981' : '#94a3b8',
                }}
              >
                <div
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    background: isCurrent ? '#4f46e5' : isPassed ? '#d1fae5' : '#e2e8f0',
                    color: isCurrent ? '#ffffff' : isPassed ? '#059669' : '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  {isPassed ? '✓' : s.num}
                </div>
                <span>{s.label}</span>
              </div>
            );
          })}
        </div>

        {/* 스텝별 본문 */}
        <div
          style={{
            padding: '24px',
            overflowY: 'auto',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          {children}
        </div>

        {/* 하단 푸터 */}
        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          {onPrev ? (
            <button
              type="button"
              onClick={onPrev}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 16px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>이전</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#94a3b8',
                fontSize: '13px',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              {dismissLabel}
            </button>
          )}
          {footerAction}
        </div>
      </div>
    </Modal>
  );
};
