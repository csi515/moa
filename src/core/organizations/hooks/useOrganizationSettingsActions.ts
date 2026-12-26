import { useCallback, useMemo, type Dispatch, type SetStateAction } from 'react';
import { getCoreClient, type Organization } from '@/lib/supabase';
import { toJsonValue } from '@/shared/kernel';
import type * as orgService from '../services/organizationService';

interface UseOrganizationSettingsActionsParams {
  currentOrganization: Organization | null;
  setMemberships: Dispatch<SetStateAction<orgService.OrganizationMembership[]>>;
  setSelectedMembership: Dispatch<SetStateAction<orgService.OrganizationMembership | null>>;
}

export function useOrganizationSettingsActions({
  currentOrganization,
  setMemberships,
  setSelectedMembership,
}: UseOrganizationSettingsActionsParams) {
  const activeCapabilities = useMemo(() => {
    const orgRecord = currentOrganization as Record<string, unknown> | null;
    const settingsRecord = currentOrganization?.settings as Record<string, unknown> | undefined;
    const raw = orgRecord?.active_capabilities;
    const fromSettings = settingsRecord?.active_capabilities;
    const customAddons = settingsRecord?.custom_addons;
    const set = new Set<string>();
    if (Array.isArray(raw)) raw.forEach((c) => typeof c === 'string' && set.add(c));
    if (Array.isArray(fromSettings)) fromSettings.forEach((c) => typeof c === 'string' && set.add(c));
    if (Array.isArray(customAddons)) customAddons.forEach((c) => typeof c === 'string' && set.add(c));
    return Array.from(set);
  }, [currentOrganization]);

  const hiddenCapabilities = useMemo(() => {
    const settingsRecord = currentOrganization?.settings as Record<string, unknown> | undefined;
    const fromSettings = settingsRecord?.hidden_capabilities;
    if (Array.isArray(fromSettings)) return fromSettings.filter((c): c is string => typeof c === 'string');
    return [];
  }, [currentOrganization]);

  const customTerms = useMemo(() => {
    const settingsRecord = currentOrganization?.settings as Record<string, unknown> | null | undefined;
    return (settingsRecord?.custom_terms ?? {}) as Record<string, string>;
  }, [currentOrganization]);

  const updateOrganizationSettingsField = useCallback(
    async (
      patchSettings: Record<string, unknown>,
      extraOrgPatch?: Record<string, unknown>
    ) => {
      const orgId = currentOrganization?.id;
      if (!orgId) return;

      const currentSettings =
        (currentOrganization.settings as Record<string, unknown> | null | undefined) || {};
      const nextSettings = {
        ...currentSettings,
        ...patchSettings,
      };

      const { error: saveError } = await getCoreClient()
        .from('organizations')
        .update({
          settings: toJsonValue(nextSettings),
        })
        .eq('id', orgId);
      if (saveError) throw saveError;

      const applyPatch = (org: Organization): Organization =>
        ({
          ...org,
          ...extraOrgPatch,
          settings: nextSettings,
        }) as unknown as Organization;

      setMemberships((prev) =>
        prev.map((m) =>
          m.organizationId === orgId
            ? { ...m, organization: applyPatch(m.organization) }
            : m
        )
      );
      setSelectedMembership((prev) =>
        prev?.organizationId === orgId
          ? { ...prev, organization: applyPatch(prev.organization) }
          : prev
      );
    },
    [currentOrganization, setMemberships, setSelectedMembership]
  );

  const updateActiveCapabilities = useCallback(
    (newCaps: string[]) =>
      updateOrganizationSettingsField(
        { active_capabilities: newCaps },
        { active_capabilities: newCaps }
      ),
    [updateOrganizationSettingsField]
  );

  const updateCustomTerms = useCallback(
    (newTerms: Record<string, string>) =>
      updateOrganizationSettingsField({ custom_terms: newTerms }),
    [updateOrganizationSettingsField]
  );

  const updateHiddenCapabilities = useCallback(
    (newHidden: string[]) =>
      updateOrganizationSettingsField({ hidden_capabilities: newHidden }),
    [updateOrganizationSettingsField]
  );

  return {
    activeCapabilities,
    hiddenCapabilities,
    customTerms,
    updateActiveCapabilities,
    updateCustomTerms,
    updateHiddenCapabilities,
  };
}
