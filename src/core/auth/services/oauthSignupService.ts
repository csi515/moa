import { getCoreClient } from '@/lib/supabase';
import {
  clearOAuthSignupIntent,
  peekOAuthSignupIntent,
  type OAuthSignupIntent,
} from '../utils/oauthSignupIntent';

export async function applyOAuthSignupIntentIfAny(): Promise<OAuthSignupIntent | null> {
  const intent = peekOAuthSignupIntent();
  if (!intent) return null;

  if (intent.mode !== 'signup') {
    clearOAuthSignupIntent();
    return intent;
  }

  const fullName = intent.fullName?.trim() || undefined;
  if (fullName) {
    const { error } = await getCoreClient().auth.updateUser({
      data: { full_name: fullName },
    });
    if (error) {
      console.warn('[oauth] failed to apply signup intent', error.message);
      return intent;
    }
  }

  clearOAuthSignupIntent();
  return intent;
}
