import React, { useEffect } from 'react';
import { useOptionalAuth } from './core/auth/AuthProvider';
import { useOptionalOrganization } from './core/organizations/OrganizationProvider';
import { resolveActiveUserRole } from './core/organizations/resolveOrganizationContext';
import { StorageService } from './services/storage';
import { bindAccessControlContextResolver } from './providers/accessControlProvider';

/** Supabase 로그인 사용자 → 조직 역할·staffId 및 MOA Authorization 컨텍스트 동기화 */
export const SupabaseRoleSync: React.FC = () => {
  const auth = useOptionalAuth();
  const org = useOptionalOrganization();

  useEffect(() => {
    if (!auth?.user) {
      bindAccessControlContextResolver(null);
      return;
    }

    const fullName =
      (auth.user.user_metadata?.full_name as string | undefined) ||
      auth.user.email?.split('@')[0] ||
      '사용자';

    const role = resolveActiveUserRole({
      loading: Boolean(org?.loading),
      currentRole: org?.currentRole ?? null,
      portalMode: 'none',
    });

    const identityPatch = {
      id: auth.user.id,
      name: fullName,
      email: auth.user.email || '',
    };

    if (role == null) {
      const previous = StorageService.getActiveUser();
      StorageService.setActiveUser({
        ...previous,
        ...identityPatch,
      });
      bindAccessControlContextResolver(null);
      return;
    }

    const activeUser = {
      ...identityPatch,
      role,
      staffId: org?.currentStaffId ?? null,
      parentCustomerId: null,
    };

    StorageService.setActiveUser(activeUser);

    bindAccessControlContextResolver({
      getActiveUser: () => activeUser,
      getOrganizationId: () => {
        if (org?.loading) return null;
        return org?.selectedMembership
          ? org.currentOrganization?.id ?? org.selectedMembership.organizationId
          : null;
      },
      getLocationId: (orgId) => {
        const activeOrgId = orgId || org?.currentOrganization?.id;
        if (!activeOrgId) return null;
        return org?.currentLocation?.id ?? null;
      },
      getOrganizationSettings: () => org?.currentOrganization?.settings ?? null,
    });

    return () => {
      bindAccessControlContextResolver(null);
    };
  }, [
    auth?.user,
    org?.loading,
    org?.selectedMembership,
    org?.currentOrganization,
    org?.currentLocation,
    org?.currentRole,
    org?.currentStaffId,
  ]);

  return null;
};
