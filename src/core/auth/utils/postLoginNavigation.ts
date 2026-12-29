import { ORG_ONBOARDING_PATH, WORKPLACE_HOME_PATH } from '../journeyStates';

const WORKPLACE_HOME = WORKPLACE_HOME_PATH;
const ORG_HOME = ORG_ONBOARDING_PATH;

export function readLoginReturnPath(params: { get(name: string): string | null }): string | null {
  const raw = params.get('returnUrl') || params.get('to');
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return null;
  }
  return raw;
}

export function resolvePostLoginPath(input: {
  returnPath: string | null;
  redirectTo?: string | null;
}): string {
  if (input.returnPath) return input.returnPath;
  const redirect = input.redirectTo?.trim();
  if (redirect && redirect !== '/' && redirect !== '/login') return redirect;
  return ORG_HOME;
}

export { WORKPLACE_HOME, ORG_HOME };
