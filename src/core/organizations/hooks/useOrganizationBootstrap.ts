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
import {
  ensureGlobalParentProfile,
  fetchParentPortalTree,
} from '@/core/parent/services/parentPortalService';
import {
  isCustomerPortalModeActive,
  isParentPortalModeActive,
} from '@/core/parent/services/appModeService';
import { isNativeApp } from '@/core/platform/capacitorPlatform';
import { registerForegroundStep } from '@/core/platform/foregroundCoordinator';
import * as orgService from '../services/organizationService';
import {
  type applyBootstrapToSession,
  type AppPortalMode,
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
  commitPortalMode: (mode: AppPortalMode) => void;
  commitMembershipSelection: (result: MembershipSelectionResult) => void;
  setMemberships: Dispatch<SetStateAction<orgService.OrganizationMembership[]>>;
  setSelectedMembership: Dispatch<SetStateAction<orgService.OrganizationMembership | null>>;
  setGlobalParentId: Dispatch<SetStateAction<string | null>>;
  setPortalChildCount: Dispatch<SetStateAction<number>>;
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
}: UseOrganizationBootstrapParams) {
  const hasLoadedInitialRef = useRef(false);
  /** 계정 전환/로그아웃 중 늦게 끝난 이전 refresh 결과가 새 상태를 덮어쓰지 않도록 */
  const refreshSeqRef = useRef(0);

  const resetLoggedOutOrgState = useCallback(() => {
    hasLoadedInitialRef.current = false;
    stopImpersonation();
    StorageService.clearOrganization();
    setMemberships([]);
    setSelectedMembership(null);
    setGlobalParentId(null);
    setPortalChildCount(0);
    setBlockedOwnerOrgIds([]);
    setOrganizationsStatus('ready');
    setOrganizationsError(null);
    commitPortalMode('none');
    orgService.clearStoredOrganizationId();
  }, [
    commitPortalMode,
    setBlockedOwnerOrgIds,
    setGlobalParentId,
    setMemberships,
    setOrganizationsError,
    setOrganizationsStatus,
    setPortalChildCount,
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

        let portalChildren = 0;
        let parentId: string | null = null;
        try {
          const tree = await fetchParentPortalTree();
          portalChildren = tree.children.length;
          parentId = tree.parent?.id ?? null;
        } catch {
          /* offline — parent 단정하지 않음 */
        }

        if (parentId === null) {
          try {
            parentId = await ensureGlobalParentProfile();
          } catch {
            /* offline */
          }
        }

        if (isStale()) return;
        setGlobalParentId(parentId);
        setPortalChildCount(portalChildren);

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
          portalChildren,
          parentId,
          parentPortalModeActive: isParentPortalModeActive(),
          customerPortalModeActive: isCustomerPortalModeActive(),
          storedOrganizationId: orgService.getStoredOrganizationId(),
        });
        commitPortalMode(session.portalMode);
        commitMembershipSelection({
          membership: session.selectedMembership,
          storage: session.storage,
        });

        const imp = getImpersonationState();
        const activeUser = userRef.current;
        if (imp.isActive && imp.orgId && activeUser && isSuperAdmin(activeUser)) {
          const matched = nextMemberships.find((m) => m.organizationId === imp.orgId);
          if (matched) {
            commitPortalMode('none');
            commitMembershipSelection({
              membership: matched,
              storage: { action: 'store', organizationId: imp.orgId },
            });
          } else {
            const impOrg = await resolveImpersonationOrganization(imp);
            if (impOrg) {
              commitPortalMode('none');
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
      commitPortalMode,
      setBlockedOwnerOrgIds,
      setGlobalParentId,
      setLoading,
      setMemberships,
      setOrganizationsError,
      setOrganizationsStatus,
      setPortalChildCount,
      setSelectedMembership,
    ]
  );

  useEffect(() => {
    void refreshOrganizations();
  }, [refreshOrganizations]);

  /** 대리 접속 종료 시 합성 멤버십을 즉시 정리하고 정상 소속 상태로 복구 */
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

  /** 네이티브 foreground: membership/org 조용히 재검증 (로딩 플래시 없음) */
  useEffect(() => {
    if (!isNativeApp()) return;
    return registerForegroundStep('org', () => {
      if (!user) return;
      return refreshOrganizations({ quiet: true });
    });
  }, [user, refreshOrganizations]);

  return { refreshOrganizations };
}
