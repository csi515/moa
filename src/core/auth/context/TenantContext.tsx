import React, { createContext, useContext } from 'react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { evictTenantMemoryCache, createTenantQueryKey } from '@/core/query/tenantQueryKeys';

export { createTenantQueryKey };

/** 매장 전환 전에 진행 중 쿼리를 취소하고 캐시를 비운다. */
export async function switchOrganization(): Promise<void> {
  evictTenantMemoryCache();
}

export interface TenantContextType {
  switchTenant: (tenantId: string) => Promise<void>;
  currentTenantId: string | null;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { selectOrganization, currentOrganization } = useOrganization();

  const switchTenant = async (tenantId: string) => {
    await switchOrganization();
    await selectOrganization(tenantId);
  };

  return (
    <TenantContext.Provider
      value={{
        switchTenant,
        currentTenantId: currentOrganization?.id ?? null,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
};

export const useTenant = (): TenantContextType => {
  const context = useContext(TenantContext);
  if (!context) {
    // Fallback: Directly delegate to useOrganization
    const { selectOrganization, currentOrganization } = useOrganization();
    return {
      switchTenant: async (tenantId: string) => {
        await switchOrganization();
        await selectOrganization(tenantId);
      },
      currentTenantId: currentOrganization?.id ?? null,
    };
  }
  return context;
};
