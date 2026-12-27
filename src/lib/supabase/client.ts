import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { dynamicAuthStorage } from '@/core/auth/services/authStorage';

import { createLogger } from '@/core/logging';

const logger = createLogger('SupabaseClient');

const defaultUrl = 'https://mock-supabase.moa.local';
const defaultKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.mock-anon-key';

const isProd = Boolean(import.meta.env?.PROD);
const isE2E = import.meta.env?.VITE_E2E === '1' || import.meta.env?.VITE_E2E === 'true';
const hasEnvConfig = Boolean(import.meta.env?.VITE_SUPABASE_URL && import.meta.env?.VITE_SUPABASE_ANON_KEY);

export function evaluateProductionEnvMisconfigured(env?: {
  PROD?: boolean | string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_E2E?: string;
}): boolean {
  const prod = Boolean(env?.PROD);
  const e2e = env?.VITE_E2E === '1' || env?.VITE_E2E === 'true';
  const configured = Boolean(env?.VITE_SUPABASE_URL && env?.VITE_SUPABASE_ANON_KEY);
  return prod && !e2e && !configured;
}

export function isProductionEnvMisconfigured(): boolean {
  return isProd && !isE2E && !hasEnvConfig;
}

if (isProd && !hasEnvConfig) {
  logger.error(
    'Critical: VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is missing in production environment.'
  );
}

const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL || defaultUrl;
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY || defaultKey;

/** Supabase 클라이언트 (core 스키마 기본) */
export const supabase: SupabaseClient<Database> = createClient<Database>(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: dynamicAuthStorage,
    },
    db: {
      schema: 'core',
    },
  }
);

/** Supabase 연결 가능 여부 */
export function isSupabaseConfigured(): boolean {
  return Boolean(import.meta.env?.VITE_SUPABASE_URL && import.meta.env?.VITE_SUPABASE_ANON_KEY);
}

/** core 스키마 클라이언트 (타입 안전) */
export function getCoreClient(): SupabaseClient<Database, 'core'> {
  return supabase as SupabaseClient<Database, 'core'>;
}
