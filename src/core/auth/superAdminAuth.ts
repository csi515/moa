import type { User } from '@supabase/supabase-js';

/**
 * 슈퍼 관리자(최고 개발자/운영자) 여부를 판별합니다.
 *
 * 보안 원칙 (20261206080000_super_admin_rls_and_rpc.sql 과 동일):
 * - 서명된 `user.app_metadata` 클레임만 신뢰합니다.
 * - 클라이언트가 수정 가능한 `user_metadata`, 이메일 문자열, `localStorage`는 신뢰하지 않습니다.
 */
export function isSuperAdmin(user: User | null): boolean {
  if (!user) return false;

  if (user.app_metadata?.is_super_admin === true) return true;
  if (user.app_metadata?.role === 'super_admin') return true;

  return false;
}
