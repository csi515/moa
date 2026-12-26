import type { ReactNode } from 'react';
import { useAuthorization } from '@/hooks/useAuthorization';
import { isOrgOwner } from '@/core/auth/permissionsRole';
import { FinanceAccessDenied } from '@/capabilities/billing/finance/components/FinanceAccessDenied';

/** /billing 등 재무 단독 라우트 — 사업주(owner/director)만 통과 */
export function FinanceRouteGate({ children }: { children: ReactNode }) {
  const { role } = useAuthorization();
  if (!isOrgOwner(role)) {
    return <FinanceAccessDenied title="수납·재무 열람 권한 제한" showDashboardCta={false} />;
  }
  return <>{children}</>;
}
