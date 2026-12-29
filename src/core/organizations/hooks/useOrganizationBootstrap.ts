import {
  useCallback,
  useEffect,
  useRef,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type { Organization } from '@/lib/supabase';
import { StorageService } from '@/services/storage';
import { runLoginAccountSync } from '@/core/accounts/loginBootstrapService';
import { applyOAuthSignupIntentIfAny } from '@/core/auth/services/oauthSignupService';
import { listBlockedOwnerOrganizations } from '@/core/auth/services/ownerBusinessGate';
import {
  getImpersonationState,
  stopImpersonation,
  resolveImpersonationOrganization,
  IMPERSONATION_CHANGE_EVENT,
} from '@/core/auth/impersonationCoordinator';
import { isSuperAdmin } from '@/core/auth/superAdminAuth';
import { isNativeApp } from '@/core/platform/capacitorPlatform';
import { registerForegroundStep } from '@/core/platform/foregroundCoordinator';
import * as orgService from '../services/organizationService';
import {
  type applyBootstrapToSession,
  type MembershipSelectionResult,
} from '../resolveOrganizationContext';

export function buildImpersonationMembership(org: Organization): orgService.OrganizationMembership {
  return {
    id: `impersonation_${org.id}`,
    organizationId: org.id,
    role: 'owner',
    staffId: null,
    parentCustomerId: null,
    organization: org,
    isCurrentContext: true,
  };
}

interface UseOrganizationBootstrapParams {
  applyBootstrap: typeof applyBootstrapToSession;
  user: Parameters<typeof isSuperAdmin>[0] | null;
  userId: string | null;
  userRef: MutableRefObject<Parameters<typeof isSuperAdmin>[0] | null>;
  hasMembershipsRef: MutableRefObject<boolean>;
  selectionEpochRef: MutableRefObject<number>;
  commitMembershipSelection: (result: MembershipSelectionResult) => void;
  setMemberships: Dispatch<SetStateAction<orgService.OrganizationMembership[]>>;
  setSelectedMembership: Dispatch<SetStateAction<orgService.OrganizationMembership | null>>;
  setBlockedOwnerOrgIds: Dispatch<SetStateAction<string[]>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setOrganizationsStatus: Dispatch<SetStateAction<'loading' | 'ready' | 'error'>>;
  setOrganizationsError: Dispatch<SetStateAction<string | null>>;
}

export function useOrganizationBootstrap({
  applyBootstrap,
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
}: UseOrganizationBootstrapParams) {
  const hasLoadedInitialRef = useRef(false);
  const refreshSeqRef = useRef(0);

  const resetLoggedOutOrgState = useCallback(() => {
    hasLoadedInitialRef.current = false;
    stopImpersonation();
    StorageService.clearOrganization();
    setMemberships([]);
    setSelectedMembership(null);
    setBlockedOwnerOrgIds([]);
    setOrganizationsStatus('ready');
    setOrganizationsError(null);
    orgService.clearStoredOrganizationId();
  }, [
    setBlockedOwnerOrgIds,
    setMemberships,
    setOrganizationsError,
    setOrganizationsStatus,
    setSelectedMembership,
  ]);

  const refreshOrganizations = useCallback(
    async (opts?: { quiet?: boolean }) => {
      const seq = ++refreshSeqRef.current;
      const startSelectionEpoch = selectionEpochRef.current;
      const isStale = () =>
        seq !== refreshSeqRef.current || startSelectionEpoch !== selectionEpochRef.current;
      if (!userId) {
        resetLoggedOutOrgState();
        setLoading(false);
        return;
      }

      const isQuiet = opts?.quiet ?? hasLoadedInitialRef.current;

      if (!isQuiet) {
        setLoading(true);
        setOrganizationsStatus('loading');
        setOrganizationsError(null);
      }
      try {
        try {
          await applyOAuthSignupIntentIfAny();
        } catch (err) {
          console.warn('[org] applyOAuthSignupIntentIfAny soft-fail:', err);
        }
        try {
          await runLoginAccountSync();
        } catch (err) {
          console.warn('[org] runLoginAccountSync soft-fail:', err);
        }

        if (isStale()) return;

        const nextMemberships = await orgService.fetchUserMembershipsWithContext();
        const ownerOrgIds = nextMemberships
          .filter((m) => m.role === 'owner')
          .map((m) => m.organizationId);
        let blockedIds: string[] = [];
        if (ownerOrgIds.length > 0) {
          try {
            blockedIds = await listBlockedOwnerOrganizations(ownerOrgIds);
          } catch {
            blockedIds = [];
          }
        }
        if (isStale()) return;
        setBlockedOwnerOrgIds(blockedIds);
        setMemberships(nextMemberships);

        const session = applyBootstrap({
          memberships: nextMemberships,
          blockedOwnerOrgIds: blockedIds,
          portalChildren: 0,
          parentId: null,
          parentPortalModeActive: false,
          customerPortalModeActive: false,
          storedOrganizationId: orgService.getStoredOrganizationId(),
        });
        commitMembershipSelection({
          membership: session.selectedMembership,
          storage: session.storage,
        });

        const imp = getImpersonationState();
        const activeUser = userRef.current;
        if (imp.isActive && imp.orgId && activeUser && isSuperAdmin(activeUser)) {
          const matched = nextMemberships.find((m) => m.organizationId === imp.orgId);
          if (matched) {
            commitMembershipSelection({
              membership: matched,
              storage: { action: 'store', organizationId: imp.orgId },
            });
          } else {
            const impOrg = await resolveImpersonationOrganization(imp);
            if (impOrg) {
              setSelectedMembership(buildImpersonationMembership(impOrg));
              orgService.storeOrganizationId(impOrg.id);
            }
          }
        }
        hasLoadedInitialRef.current = true;
        setOrganizationsError(null);
        setOrganizationsStatus('ready');
      } catch (err) {
        if (isStale()) return;
        console.error('[org] refreshOrganizations failed', err);
        const rawMessage =
          err instanceof Error
            ? err.message
            : typeof err === 'object' && err !== null && 'message' in err
              ? String((err as { message: unknown }).message)
              : String(err ?? '');
        const message =
          /failed to fetch|network|offline|load failed/i.test(rawMessage)
            ? '네트워크 연결을 확인한 뒤 다시 시도해 주세요.'
            : rawMessage || '사업장 정보를 불러오지 못했습니다.';
        if (isQuiet && hasMembershipsRef.current) {
          setOrganizationsStatus((prev) => (prev === 'loading' ? 'ready' : prev));
          return;
        }
        setOrganizationsError(message);
        setOrganizationsStatus('error');
      } finally {
        if (!isStale()) setLoading(false);
      }
    },
    [
      applyBootstrap,
      userId,
      userRef,
      hasMembershipsRef,
      selectionEpochRef,
      commitMembershipSelection,
      resetLoggedOutOrgState,
      setBlockedOwnerOrgIds,
      setLoading,
      setMemberships,
      setOrganizationsError,
      setOrganizationsStatus,
      setSelectedMembership,
    ]
  );

  useEffect(() => {
    void refreshOrganizations();
  }, [refreshOrganizations]);

  useEffect(() => {
    const handleImpersonationSync = () => {
      const imp = getImpersonationState();
      if (!imp.isActive) {
        setSelectedMembership((prev) => {
          if (prev?.id.startsWith('impersonation_')) {
            return null;
          }
          return prev;
        });
        void refreshOrganizations({ quiet: true });
      }
    };
    window.addEventListener(IMPERSONATION_CHANGE_EVENT, handleImpersonationSync);
    window.addEventListener('storage', handleImpersonationSync);
    return () => {
      window.removeEventListener(IMPERSONATION_CHANGE_EVENT, handleImpersonationSync);
      window.removeEventListener('storage', handleImpersonationSync);
    };
  }, [refreshOrganizations, setSelectedMembership]);

  useEffect(() => {
    if (!isNativeApp()) return;
    return registerForegroundStep('org', () => {
      if (!user) return;
      return refreshOrganizations({ quiet: true });
    });
  }, [user, refreshOrganizations]);

  return { refreshOrganizations };
}
