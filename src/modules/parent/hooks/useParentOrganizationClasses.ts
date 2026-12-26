import { useTenantClasses } from '@/core/query/useTenantEntities';

export function useParentOrganizationClasses(organizationId?: string) {
  return useTenantClasses(organizationId).data;
}
