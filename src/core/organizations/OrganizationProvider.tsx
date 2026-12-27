import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { IndustryType } from '../industry/types';
import { useAuth } from '../auth/AuthProvider';
import { saveOrganizationBusinessStatus } from '../auth/services/ownerBusinessGate';
import type { Organization, MemberRole } from '../../lib/supabase';
import { StorageService } from '../../services/storage';
import {
  isCustomerPortalModeActive,
  isParentPortalModeActive,
  setCustomerPortalModeActive,
  setParentPortalModeActive,
} from '../parent/services/appModeService';
import * as orgService from './services/organizationService';
import {
  applyBootstrapToSession,
  computePortalAccessFlags,
  deriveSelectionFields,
  portalModeToFlags,
  resolveMembershipById,
  resolveMembershipByOrganizationId,
  resolveMembershipAfterRefresh,
  nextOrganizationLocalStateAction,
  STAFF_ROLES,
  type AppPortalMode,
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
import { usePortalModeActions } from './hooks/usePortalModeActions';
import { useOrganizationSettingsActions } from './hooks/useOrganizationSettingsActions';

export { buildImpersonationMembership };

/**
 * OrganizationProvider 책임 (단일 Context 유지):
 * 1. membership 목록 조회·갱신 (useOrganizationBootstrap)
 * 2. Organization Selection (selectedMembership + localStorage org id)
 * 3. Portal Mode (parent/customer/none) — usePortalModeActions
 * 4. parent profile (globalParentId, portalChildCount)
 * 5. blocked owner org ids
 * 6. settings/capability/terminology 업데이트 — useOrganizationSettingsActions
 */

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
  portalMode: AppPortalMode;
  organizationsStatus: 'loading' | 'ready' | 'error';
  organizationsError: string | null;
  currentRole: MemberRole | null;
  currentStaffId: string | null;
  currentParentCustomerId: string | null;
  globalParentId: string | null;
  isParentOnly: boolean;
  isCustomerOnly: boolean;
  canAccessParentPortal: boolean;
  canAccessCustomerPortal: boolean;
  parentPortalActive: boolean;
  customerPortalActive: boolean;
  portalChildCount: number;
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
  /** 설정 저장 직후 헤더·사업장 선택 UI에 이름 반영 */
  patchOrganization: (organizationId: string, patch: { name: string }) => void;
  enterParentPortal: () => void;
  exitParentPortal: () => void;
  enterCustomerPortal: () => void;
  exitCustomerPortal: () => void;
  activeCapabilities: string[];
  hiddenCapabilities: string[];
  customTerms: Record<string, string>;
  updateActiveCapabilities: (newCaps: string[]) => Promise<void>;
  updateHiddenCapabilities: (newHidden: string[]) => Promise<void>;
  updateCustomTerms: (newTerms: Record<string, string>) => Promise<void>;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

function readStoredPortalMode(): AppPortalMode {
  if (isParentPortalModeActive()) return 'parent';
  if (isCustomerPortalModeActive()) return 'customer';
  return 'none';
}

export const OrganizationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const userRef = useRef(user);
  userRef.current = user;

  // ── Source state ──────────────────────────────────────────────
  const [memberships, setMemberships] = useState<orgService.OrganizationMembership[]>([]);
  const [selectedMembership, setSelectedMembership] =
    useState<orgService.OrganizationMembership | null>(null);
  const [portalMode, setPortalMode] = useState<AppPortalMode>(readStoredPortalMode);
  const [globalParentId, setGlobalParentId] = useState<string | null>(null);
  const [portalChildCount, setPortalChildCount] = useState(0);
  const [blockedOwnerOrgIds, setBlockedOwnerOrgIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [organizationsStatus, setOrganizationsStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');
  const [organizationsError, setOrganizationsError] = useState<string | null>(null);
  const hasMembershipsRef = useRef(false);

  // ── Derived: selection ────────────────────────────────────────
  const {
    currentOrganization,
    currentRole,
    currentStaffId,
    currentParentCustomerId,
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

  const portalAccess = useMemo(
    () =>
      computePortalAccessFlags(memberships, {
        blockedOwnerOrgIds,
        portalChildren: portalChildCount,
        parentId: globalParentId,
      }),
    [memberships, blockedOwnerOrgIds, portalChildCount, globalParentId]
  );

  const { parentPortalActive, customerPortalActive } = portalModeToFlags(portalMode);

  // 테넌트·포털·역할 컨텍스트 전환 시 TanStack Query 캐시 원자적 소멸 (Tenant Leaking 원천 차단)
  const prevContextKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const contextKey = `${currentOrganization?.id ?? ''}:${portalMode}:${selectedMembership?.role ?? ''}`;
    if (prevContextKeyRef.current !== null && prevContextKeyRef.current !== contextKey) {
      void evictTenantMemoryCache();
    }
    prevContextKeyRef.current = contextKey;
  }, [currentOrganization?.id, portalMode, selectedMembership?.role]);

  const selectionEpochRef = useRef(0);
  const bumpSelectionEpoch = useCallback(() => {
    selectionEpochRef.current += 1;
  }, []);

  /** 선택 결과 1곳 커밋 (상태 + localStorage 부작용) */
  const commitMembershipSelection = useCallback((result: MembershipSelectionResult) => {
    setSelectedMembership(result.membership);
    if (result.storage.action === 'store') {
      orgService.storeOrganizationId(result.storage.organizationId);
    } else if (result.storage.action === 'clear') {
      orgService.clearStoredOrganizationId();
    }
  }, []);

  const commitPortalMode = useCallback((mode: AppPortalMode) => {
    setPortalMode(mode);
    setParentPortalModeActive(mode === 'parent');
    setCustomerPortalModeActive(mode === 'customer');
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
    commitPortalMode,
    commitMembershipSelection,
    setMemberships,
    setSelectedMembership,
    setGlobalParentId,
    setPortalChildCount,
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
      if (STAFF_ROLES.has(membership.role)) {
        commitPortalMode('none');
      }
      applyMembershipSelection(memberships, membershipId);
      setMemberships((prev) =>
        prev.map((item) => ({ ...item, isCurrentContext: item.id === membershipId }))
      );
    },
    [memberships, applyMembershipSelection, currentOrganization?.id, commitPortalMode, bumpSelectionEpoch]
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
            commitPortalMode('none');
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
      if (STAFF_ROLES.has(resolved.membership.role)) {
        commitPortalMode('none');
      }
      applyMembershipSelection(list, resolved.membership.id);
      setMemberships(
        list.map((item) => ({
          ...item,
          isCurrentContext: item.id === resolved.membership?.id,
        }))
      );
    },
    [memberships, currentOrganization?.id, commitPortalMode, applyMembershipSelection, bumpSelectionEpoch]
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
    enterParentPortal,
    exitParentPortal,
    enterCustomerPortal,
    exitCustomerPortal,
  } = usePortalModeActions({
    userId,
    memberships,
    selectedMembership,
    currentOrganization,
    commitPortalMode,
    commitMembershipSelection,
    applyMembershipSelection,
    selectOrganization,
    bumpSelectionEpoch,
  });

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
        portalMode,
        organizationsStatus,
        organizationsError,
        currentRole,
        currentStaffId,
        currentParentCustomerId,
        globalParentId,
        isParentOnly: portalAccess.isParentOnly,
        isCustomerOnly: portalAccess.isCustomerOnly,
        canAccessParentPortal: portalAccess.canAccessParentPortal,
        canAccessCustomerPortal: portalAccess.canAccessCustomerPortal,
        parentPortalActive,
        customerPortalActive,
        portalChildCount,
        blockedOwnerOrgIds,
        loading,
        selectOrganization,
        selectLocation,
        switchMembership,
        clearOrganization,
        createOrganization,
        refreshOrganizations,
        patchOrganization,
        enterParentPortal,
        exitParentPortal,
        enterCustomerPortal,
        exitCustomerPortal,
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
