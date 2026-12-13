import React from 'react';
import { useParams } from 'react-router-dom';
import { PublicOrgLanding } from '@/core/public/PublicOrgLanding';

interface PublicOrgLandingPageProps {
  mode?: 'default' | 'consultation';
}

export const PublicOrgLandingPage: React.FC<PublicOrgLandingPageProps> = ({ mode = 'default' }) => {
  const { code } = useParams<{ code: string }>();
  return (
    <div className="max-w-[1440px] mx-auto w-full">
      <PublicOrgLanding code={code || ''} mode={mode} />
    </div>
  );
};

export default PublicOrgLandingPage;
