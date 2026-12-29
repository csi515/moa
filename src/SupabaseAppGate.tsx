import React, { Suspense, lazy, type FC, type ReactNode } from 'react';
import { useAuth } from '@/core/auth/AuthProvider';
import { JOURNEY_LOADING_MESSAGES } from '@/core/auth/journeyStates';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { StorageHydrator } from '@/StorageHydrator';
import { LoadingScreen } from '@/shared/components/LoadingScreen';
import { OwnerOperationStoppedView } from '@/core/organizations/OwnerOperationStoppedView';
import { OrganizationSelector } from '@/core/organizations/OrganizationSelector';
import { PendingStaffInviteGate } from '@/core/staff/components/PendingStaffInviteGate';

const LazyIndustryAppRouter = lazy(() =>
  import('@/app/industry/IndustryAppRouter').then((m) => ({ default: m.IndustryAppRouter }))
);
const IndustryAppRouter: FC = () => (
  <Suspense fallback={<LoadingScreen />}>
    <LazyIndustryAppRouter />
  </Suspense>
);

interface SupabaseAppGateProps {
  children?: ReactNode;
}

export const SupabaseAppGate: FC<SupabaseAppGateProps> = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const {
    loading: orgLoading,
    organizationsStatus,
    currentOrganization,
    selectedMembership,
    blockedOwnerOrgIds,
    refreshOrganizations,
  } = useOrganization();

  if (authLoading) {
    return <LoadingScreen message={JOURNEY_LOADING_MESSAGES.checkingSession} />;
  }
  if (!user) {
    return null;
  }
  if ((orgLoading || organizationsStatus === 'loading') && !currentOrganization) {
    return (
      <LoadingScreen
        message={JOURNEY_LOADING_MESSAGES.loadingOrganizations}
        onRetry={() => void refreshOrganizations()}
      />
    );
  }
  if (currentOrganization && blockedOwnerOrgIds.includes(currentOrganization.id)) {
    return <OwnerOperationStoppedView />;
  }
  if (!currentOrganization || !selectedMembership) {
    return <OrganizationSelector />;
  }

  return (
    <StorageHydrator
      organizationId={currentOrganization.id}
      industryType={currentOrganization.industry_type}
    >
      <PendingStaffInviteGate />
      {children ?? <IndustryAppRouter />}
    </StorageHydrator>
  );
};
