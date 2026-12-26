import { logger } from '@/core/logging/logger';
import { reportRuntimeError } from '@/shared/errors/runtimeErrorReporter';

let envValidated = false;

export function validateStartupEnv(): void {
  if (envValidated) return;
  envValidated = true;

  const url = import.meta.env?.VITE_SUPABASE_URL;
  const anonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    const missing = [!url && 'VITE_SUPABASE_URL', !anonKey && 'VITE_SUPABASE_ANON_KEY']
      .filter(Boolean)
      .join(', ');
    if (import.meta.env.PROD) {
      logger.error('[envValidation] Missing required Supabase env:', missing);
      reportRuntimeError({
        source: 'window_error',
        error: new Error(`Missing required environment variables: ${missing}`),
      });
    } else {
      logger.warn(`[envValidation] ${missing} 미설정 — 로컬 Mock/Storage 모드로 동작합니다.`);
    }
  }
}
