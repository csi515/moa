const OAUTH_INTENT_KEY = 'moa_oauth_signup_intent';

export type OAuthSignupIntent = {
  mode: 'login' | 'signup';
  fullName?: string;
};

function getSessionItemSafe(key: string): string | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function setSessionItemSafe(key: string, value: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function removeSessionItemSafe(key: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function saveOAuthSignupIntent(intent: OAuthSignupIntent): void {
  setSessionItemSafe(OAUTH_INTENT_KEY, JSON.stringify(intent));
}

export function peekOAuthSignupIntent(): OAuthSignupIntent | null {
  const raw = getSessionItemSafe(OAUTH_INTENT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as OAuthSignupIntent;
  } catch {
    return null;
  }
}

export function clearOAuthSignupIntent(): void {
  removeSessionItemSafe(OAUTH_INTENT_KEY);
}

export function consumeOAuthSignupIntent(): OAuthSignupIntent | null {
  const intent = peekOAuthSignupIntent();
  clearOAuthSignupIntent();
  return intent;
}
