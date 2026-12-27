import { useCallback } from 'react';
import type { Organization } from '@/lib/supabase';
import { StorageService } from '@/services/storage';
import { evictTenantMemoryCache } from '@/core/query/tenantQueryKeys';
import * as orgService from '../services/organizationService';
import {
  CUSTOMER_ROLES,
  type AppPortalMode,
  type MembershipSelectionResult,
} from '../resolveOrganizationContext';
import { useGuardianDeepLinkPortalSync } from './useGuardianDeepLinkPortalSync';

const PREV_STAFF_ORG_KEY = 'moa.prevStaffOrgId';

interface UsePortalModeActionsParams {
  userId?: string | null;
  memberships: orgService.OrganizationMembership[];
  selectedMembership: orgService.OrganizationMembership | null;
  currentOrganization: Organization | null;
  commitPortalMode: (mode: AppPortalMode) => void;
  commitMembershipSelection: (result: MembershipSelectionResult) => void;
  applyMembershipSelection: (
    list: orgService.OrganizationMembership[],
    membershipId: string | null
  ) => void;
  selectOrganization: (organizationId: string) => Promise<void>;
  bumpSelectionEpoch?: () => void;
}

export function usePortalModeActions({
  userId,
  memberships,
  selectedMembership,
  currentOrganization,
  commitPortalMode,
  commitMembershipSelection,
  applyMembershipSelection,
  selectOrganization,
  bumpSelectionEpoch,
}: UsePortalModeActionsParams) {
  const savePrevStaffOrg = useCallback(() => {
    const currentOrgId = selectedMembership?.organizationId || currentOrganization?.id;
    if (!currentOrgId) return;
    try {
      sessionStorage.setItem(PREV_STAFF_ORG_KEY, currentOrgId);
    } catch {
      // private mode
    }
  }, [selectedMembership, currentOrganization]);

  const restorePrevStaffOrg = useCallback(
    (label: string) => {
      try {
        const savedOrgId = sessionStorage.getItem(PREV_STAFF_ORG_KEY);
        if (savedOrgId) {
          sessionStorage.removeItem(PREV_STAFF_ORG_KEY);
          void selectOrganization(savedOrgId).catch((err) => {
            console.warn(`[org] failed to restore workplace org after exiting ${label}:`, err);
          });
        }
      } catch {
        // ignore
      }
    },
    [selectOrganization]
  );

  const enterParentPortal = useCallback(() => {
    bumpSelectionEpoch?.();
    savePrevStaffOrg();
    commitPortalMode('parent');
    StorageService.clearOrganization();
    orgService.clearStoredOrganizationId();
    applyMembershipSelection(memberships, null);
    void orgService.clearActiveMembership().catch(() => undefined);
    void evictTenantMemoryCache();
  }, [bumpSelectionEpoch, savePrevStaffOrg, commitPortalMode, applyMembershipSelection, memberships]);

  useGuardianDeepLinkPortalSync(userId ?? undefined, enterParentPortal);

  const exitParentPortal = useCallback(() => {
    bumpSelectionEpoch?.();
    commitPortalMode('none');
    void evictTenantMemoryCache();
    restorePrevStaffOrg('parent portal');
  }, [bumpSelectionEpoch, commitPortalMode, restorePrevStaffOrg]);

  const enterCustomerPortal = useCallback(() => {
    bumpSelectionEpoch?.();
    savePrevStaffOrg();
    const customerMembership =
      memberships.find((m) => CUSTOMER_ROLES.has(m.role) && m.isCurrentContext) ||
      memberships.find((m) => CUSTOMER_ROLES.has(m.role)) ||
      null;
    if (customerMembership) {
      void orgService.setActiveMembership(customerMembership.id).catch(() => undefined);
      commitMembershipSelection({
        membership: customerMembership,
        storage: { action: 'store', organizationId: customerMembership.organizationId },
      });
    } else {
      void orgService.clearActiveMembership().catch(() => undefined);
      StorageService.clearOrganization();
      orgService.clearStoredOrganizationId();
      applyMembershipSelection(memberships, null);
    }
    commitPortalMode('customer');
    void evictTenantMemoryCache();
  }, [
    bumpSelectionEpoch,
    savePrevStaffOrg,
    memberships,
    commitMembershipSelection,
    applyMembershipSelection,
    commitPortalMode,
  ]);

  const exitCustomerPortal = useCallback(() => {
    bumpSelectionEpoch?.();
    commitPortalMode('none');
    void evictTenantMemoryCache();
    restorePrevStaffOrg('customer portal');
  }, [bumpSelectionEpoch, commitPortalMode, restorePrevStaffOrg]);

  return {
    enterParentPortal,
    exitParentPortal,
    enterCustomerPortal,
    exitCustomerPortal,
  };
}
