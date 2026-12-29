import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { IndustryType } from '../industry/types';
import { useAuth } from '../auth/AuthProvider';
import { saveOrganizationBusinessStatus } from '../auth/services/ownerBusinessGate';
import type { Organization, MemberRole } from '../../lib/supabase';
import { StorageService } from '../../services/storage';
import * as orgService from './services/organizationService';
import {
  applyBootstrapToSession,
  deriveSelectionFields,
  resolveMembershipById,
  resolveMembershipByOrganizationId,
  resolveMembershipAfterRefresh,
  nextOrganizationLocalStateAction,
  type MembershipSelectionResult,
} from './resolveOrganizationContext';
import { useOrganizationLocationState } from '@/core/locations/useOrganizationLocationState';
import type { Location } from '@/core/locations/types';
import { evictTenantMemoryCache } from '@/core/query/tenantQueryKeys';
import {
  getImpersonationState,
  resolveImpersonationOrganization,
} from '../auth/impersonationCoordinator';
import { isSuperAdmin } from '../auth/superAdminAuth';
import {
  useOrganizationBootstrap,
  buildImpersonationMembership,
} from './hooks/useOrganizationBootstrap';
import { useOrganizationSettingsActions } from './hooks/useOrganizationSettingsActions';

export { buildImpersonationMembership };

interface OrganizationContextType {
  organizations: orgService.OrganizationMembership[];
  memberships: orgService.OrganizationMembership[];
  selectedMembership: orgService.OrganizationMembership | null;
  currentOrganization: Organization | null;
  locations: Location[];
  currentLocation: Location | null;
  locationLabel: string;
  canChangeLocation: boolean;
  canClearLocation: boolean;
  locationsStatus: 'loading' | 'ready' | 'error';
  organizationsStatus: 'loading' | 'ready' | 'error';
  organizationsError: string | null;
  currentRole: MemberRole | null;
  currentStaffId: string | null;
  blockedOwnerOrgIds: string[];
  loading: boolean;
  selectOrganization: (organizationId: string) => Promise<void>;
  selectLocation: (locationId: string | null) => void;
  switchMembership: (membershipId: string) => Promise<void>;
  clearOrganization: () => void;
  createOrganization: (
    name: string,
    industryType?: IndustryType | string,
    settings?: orgService.CreateOrganizationFormExtras
  ) => Promise<string>;
  refreshOrganizations: (opts?: { quiet?: boolean }) => Promise<void>;
  patchOrganization: (organizationId: string, patch: { name: string }) => void;
  activeCapabilities: string[];
  hiddenCapabilities: string[];
  customTerms: Record<string, string>;
  updateActiveCapabilities: (newCaps: string[]) => Promise<void>;
  updateHiddenCapabilities: (newHidden: string[]) => Promise<void>;
  updateCustomTerms: (newTerms: Record<string, string>) => Promise<void>;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

export const OrganizationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const userRef = useRef(user);
  userRef.current = user;

  const [memberships, setMemberships] = useState<orgService.OrganizationMembership[]>([]);
  const [selectedMembership, setSelectedMembership] =
    useState<orgService.OrganizationMembership | null>(null);
  const [blockedOwnerOrgIds, setBlockedOwnerOrgIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [organizationsStatus, setOrganizationsStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');
  const [organizationsError, setOrganizationsError] = useState<string | null>(null);
  const hasMembershipsRef = useRef(false);

  const {
    currentOrganization,
    currentRole,
    currentStaffId,
  } = deriveSelectionFields(selectedMembership);
  const {
    locations,
    currentLocation,
    selectLocation,
    locationLabel,
    canChangeLocation,
    canClearLocation,
    locationsStatus,
  } = useOrganizationLocationState(currentOrganization?.id ?? null, currentRole);
  hasMembershipsRef.current = memberships.length > 0;

  const prevContextKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const contextKey = `${currentOrganization?.id ?? ''}:${selectedMembership?.role ?? ''}`;
    if (prevContextKeyRef.current !== null && prevContextKeyRef.current !== contextKey) {
      void evictTenantMemoryCache();
    }
    prevContextKeyRef.current = contextKey;
  }, [currentOrganization?.id, selectedMembership?.role]);

  const selectionEpochRef = useRef(0);
  const bumpSelectionEpoch = useCallback(() => {
    selectionEpochRef.current += 1;
  }, []);

  const commitMembershipSelection = useCallback((result: MembershipSelectionResult) => {
    setSelectedMembership(result.membership);
    if (result.storage.action === 'store') {
      orgService.storeOrganizationId(result.storage.organizationId);
    } else if (result.storage.action === 'clear') {
      orgService.clearStoredOrganizationId();
    }
  }, []);

  const applyMembershipSelection = useCallback(
    (list: orgService.OrganizationMembership[], membershipId: string | null) => {
      commitMembershipSelection(resolveMembershipById(list, membershipId));
    },
    [commitMembershipSelection]
  );

  const { refreshOrganizations } = useOrganizationBootstrap({
    applyBootstrap: applyBootstrapToSession,
    user,
    userId,
    userRef,
    hasMembershipsRef,
    selectionEpochRef,
    commitMembershipSelection,
    setMemberships,
    setSelectedMembership,
    setBlockedOwnerOrgIds,
    setLoading,
    setOrganizationsStatus,
    setOrganizationsError,
  });

  const switchMembership = useCallback(
    async (membershipId: string) => {
      const membership = memberships.find((m) => m.id === membershipId);
      if (!membership) {
        throw new Error('소속 정보를 찾을 수 없습니다.');
      }

      bumpSelectionEpoch();
      await orgService.setActiveMembership(membershipId);

      if (
        nextOrganizationLocalStateAction(currentOrganization?.id, membership.organizationId) ===
        'clear'
      ) {
        StorageService.clearOrganization();
      }
      await evictTenantMemoryCache();
      applyMembershipSelection(memberships, membershipId);
      setMemberships((prev) =>
        prev.map((item) => ({ ...item, isCurrentContext: item.id === membershipId }))
      );
    },
    [memberships, applyMembershipSelection, currentOrganization?.id, bumpSelectionEpoch]
  );

  const selectOrganization = useCallback(
    async (organizationId: string) => {
      bumpSelectionEpoch();
      let list = memberships;
      let resolved = resolveMembershipByOrganizationId(list, organizationId);
      if (!resolved.membership) {
        list = await orgService.fetchUserMembershipsWithContext();
        setMemberships(list);
        resolved = resolveMembershipAfterRefresh(memberships, list, organizationId);
      }
      if (!resolved.membership) {
        const imp = getImpersonationState();
        const activeUser = userRef.current;
        if (activeUser && isSuperAdmin(activeUser) && imp.isActive && imp.orgId === organizationId) {
          const impOrg = await resolveImpersonationOrganization(imp);
          if (impOrg) {
            if (
              nextOrganizationLocalStateAction(currentOrganization?.id, impOrg.id) === 'clear'
            ) {
              StorageService.clearOrganization();
            }
            await evictTenantMemoryCache();
            setSelectedMembership(buildImpersonationMembership(impOrg));
            orgService.storeOrganizationId(impOrg.id);
            return;
          }
        }
        throw new Error('소속 정보를 찾을 수 없습니다.');
      }

      await orgService.setActiveMembership(resolved.membership.id);
      if (
        nextOrganizationLocalStateAction(currentOrganization?.id, resolved.membership.organizationId) ===
        'clear'
      ) {
        StorageService.clearOrganization();
      }
      await evictTenantMemoryCache();
      applyMembershipSelection(list, resolved.membership.id);
      setMemberships(
        list.map((item) => ({
          ...item,
          isCurrentContext: item.id === resolved.membership?.id,
        }))
      );
    },
    [memberships, currentOrganization?.id, applyMembershipSelection, bumpSelectionEpoch]
  );

  const clearOrganization = useCallback(async () => {
    bumpSelectionEpoch();
    try {
      await orgService.clearActiveMembership();
    } catch (error) {
      console.error('Failed to clear active membership:', error);
    }
    orgService.clearStoredOrganizationId();
    setSelectedMembership(null);
    StorageService.clearOrganization();
    await evictTenantMemoryCache();
  }, [bumpSelectionEpoch]);

  const createOrganization = useCallback(
    async (
      name: string,
      industryType: IndustryType | string = 'piano',
      settings?: orgService.CreateOrganizationFormExtras
    ) => {
      const orgId = await orgService.createOrganization(
        orgService.toCreateOrganizationOptions(name, industryType, settings)
      );
      if (settings?.businessNumber) {
        await saveOrganizationBusinessStatus(orgId, '01');
      }
      return orgId;
    },
    []
  );

  const patchOrganization = useCallback((organizationId: string, patch: { name: string }) => {
    const nextName = patch.name.trim();
    if (!nextName) return;

    setMemberships((prev) =>
      prev.map((m) =>
        m.organizationId === organizationId
          ? { ...m, organization: { ...m.organization, name: nextName } }
          : m
      )
    );
    setSelectedMembership((prev) =>
      prev?.organizationId === organizationId
        ? { ...prev, organization: { ...prev.organization, name: nextName } }
        : prev
    );
  }, []);

  const {
    activeCapabilities,
    hiddenCapabilities,
    customTerms,
    updateActiveCapabilities,
    updateCustomTerms,
    updateHiddenCapabilities,
  } = useOrganizationSettingsActions({
    currentOrganization,
    setMemberships,
    setSelectedMembership,
  });

  return (
    <OrganizationContext.Provider
      value={{
        organizations: memberships,
        memberships,
        selectedMembership,
        currentOrganization,
        locations,
        currentLocation,
        locationLabel,
        canChangeLocation,
        canClearLocation,
        locationsStatus,
        organizationsStatus,
        organizationsError,
        currentRole,
        currentStaffId,
        blockedOwnerOrgIds,
        loading,
        selectOrganization,
        selectLocation,
        switchMembership,
        clearOrganization,
        createOrganization,
        refreshOrganizations,
        patchOrganization,
        activeCapabilities,
        hiddenCapabilities,
        customTerms,
        updateActiveCapabilities,
        updateHiddenCapabilities,
        updateCustomTerms,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
};

export function useOrganization(): OrganizationContextType {
  const context = useContext(OrganizationContext);
  if (!context) {
    throw new Error('useOrganization must be used within OrganizationProvider');
  }
  return context;
}

export function useOptionalOrganization(): OrganizationContextType | null {
  return useContext(OrganizationContext) ?? null;
}
