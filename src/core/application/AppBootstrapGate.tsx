import React, { Component, type ErrorInfo, type FC, type ReactNode } from 'react';
import { useAuth } from '@/core/auth/AuthProvider';
import { JOURNEY_LOADING_MESSAGES } from '@/core/auth/journeyStates';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { LoadingScreen } from '@/shared/components/LoadingScreen';
import { reportRuntimeError } from '@/shared/errors/runtimeErrorReporter';
import { userFacingErrorMessage } from '@/shared/errors/userFacingError';
import { isStaleChunkError, reloadOnceForStaleAssets } from '@/shared/pwa/reloadOnStaleChunk';

class WorkspaceErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: userFacingErrorMessage(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[WorkspaceErrorBoundary]', error, info.componentStack);
    reportRuntimeError({
      source: 'workspace_error_boundary',
      error,
      componentStack: info.componentStack,
    });
    if (isStaleChunkError(error)) {
      reloadOnceForStaleAssets();
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">일시적인 화면 오류가 발생했습니다</h2>
            <p className="text-xs text-slate-500 break-words">{this.state.message}</p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2 min-h-[44px] rounded-xl bg-blue-500 text-white text-xs font-bold hover:bg-blue-600"
              >
                다시 시도
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.href = '/';
                }}
                className="px-4 py-2 min-h-[44px] rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50"
              >
                홈으로 이동
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface AppBootstrapGateProps {
  children: ReactNode;
}

/**
 * AppBootstrapGate
 *
 * 인증 및 사업장/업종 해석이 완료될 때까지 RefineApp 마운트를 지연시킵니다.
 * - 인증 확인 중: LoadingScreen
 * - 비인증 상태 (!user): 로그인/공개 라우트 처리를 위해 RefineApp 렌더 허용
 * - 인증된 사용자:
 *   - 사업장/멤버십 로딩 상태: LoadingScreen
 *   - 멤버십 fetch 실패(0건): RefineApp 마운트 허용 → OrganizationSelector 가 재시도·개설 UX
 *   - 사업장/업종 확정 후: children 마운트
 */
export const AppBootstrapGate: FC<AppBootstrapGateProps> = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const {
    loading: orgLoading,
    organizationsStatus,
    refreshOrganizations,
    currentOrganization,
  } = useOrganization();

  if (authLoading) {
    return <LoadingScreen message={JOURNEY_LOADING_MESSAGES.checkingSession} />;
  }

  if (!user) {
    return <>{children}</>;
  }

  // 최초 로드 시(currentOrganization 미확정)에만 전체 로딩 스피너 표시
  // 이미 사업장이 로드된 후의 백그라운드 재검증 중에는 기존 화면과 모달/입력 상태 보존
  if ((orgLoading || organizationsStatus === 'loading') && !currentOrganization) {
    return (
      <LoadingScreen
        message={JOURNEY_LOADING_MESSAGES.loadingOrganizations}
        onRetry={() => void refreshOrganizations()}
      />
    );
  }

  // error + 0 membership 도 Selector 로 보낸다 (게이트에서 막지 않음)
  return <WorkspaceErrorBoundary>{children}</WorkspaceErrorBoundary>;
};

export default AppBootstrapGate;
