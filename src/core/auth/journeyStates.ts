/**
 * 회원가입 → 로그인 → 사업장 → hydrate → 업무 준비까지의 Core 여정 상태 SSOT.
 * 게이트·로딩 화면은 이 메시지 맵만 참조한다.
 */

export type AppJourneyState =
  | 'unauthenticated'
  | 'emailPending'
  | 'checkingSession'
  | 'loadingOrganizations'
  | 'needsOrganization'
  | 'hydrating'
  | 'ready';

export const JOURNEY_LOADING_MESSAGES: Record<
  Extract<AppJourneyState, 'checkingSession' | 'loadingOrganizations' | 'hydrating'>,
  string
> = {
  checkingSession: '로그인 세션을 확인하는 중...',
  loadingOrganizations: '사업장 정보를 불러오는 중...',
  hydrating: '데이터를 불러오는 중...',
};

export const ORG_ONBOARDING_PATH = '/onboarding/org';
export const WORKPLACE_HOME_PATH = '/workspace';
export const AUTH_RECOVERY_PATH = '/auth/recovery';
export const INVITE_ACCEPT_PATH = '/invite/accept';

export function isOrgOnboardingPath(pathname: string): boolean {
  return pathname === ORG_ONBOARDING_PATH || pathname.startsWith(`${ORG_ONBOARDING_PATH}/`);
}
