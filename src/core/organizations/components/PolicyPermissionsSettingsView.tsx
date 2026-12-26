import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Shield } from 'lucide-react';
import { Button, SettingsCard } from '@/shared/components/ui';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { PolicySettingsCard } from './PolicySettingsCard';
import { FieldDefinitionsSettingsCard } from './FieldDefinitionsSettingsCard';
import { OrganizationAuditLogCard } from '@/core/audit/components/OrganizationAuditLogCard';

/**
 * 5번째 설정 카테고리: [권한·정책]
 * - 직급 및 권한 매트릭스 바로가기
 * - 자원 배정·세금·예약 라이프사이클 운영 정책
 * - 고객·상품 커스텀 필드 정의
 */
export const PolicyPermissionsSettingsView: FC = () => {
  const navigate = useNavigate();

  return (
    <div className={`${DESKTOP_CONTAINERS.content} space-y-6`}>
      <SettingsCard
        className="sm:p-6"
        title="직급 및 권한 매트릭스 설정"
        icon={<Shield className="w-4 h-4 text-slate-700" />}
        action={
          <Button
            type="button"
            variant="primary"
            size="md"
            rightIcon={<ChevronRight className="w-4 h-4" />}
            onClick={() => navigate('/workspace/settings/roles')}
          >
            권한 관리 열기
          </Button>
        }
      >
        <p className="text-xs text-slate-500 leading-relaxed">
          원장, 부원장, 전임·파트 강사, 행정 매니저 등 직급을 구성하고 각 메뉴와 기능의 열람·수정 권한을 제어합니다.
        </p>
      </SettingsCard>

      <PolicySettingsCard />

      <FieldDefinitionsSettingsCard />

      <OrganizationAuditLogCard />
    </div>
  );
};

export default PolicyPermissionsSettingsView;
