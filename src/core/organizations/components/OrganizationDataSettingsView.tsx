import type { FC } from 'react';
import { SlidersHorizontal, AlertTriangle } from 'lucide-react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { usePermissions } from '@/core/auth/usePermissions';
import { useModuleLabels } from '@/core/labels';
import { getPlaceLabel, getCustomerLabel, getFeeLabel } from '@/core/industry/industryUi';
import { SegmentedControl, SettingsCard } from '@/shared/components/ui';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { useUiDensity, type UiDensity } from '@/shared/theme/uiDensity';
import { DataExportCenterCard } from './DataExportCenterCard';
import {
  OrganizationBackupCard,
  OrganizationDangerZoneCard,
} from './OrganizationSettingsCards';
import { AccountDeletionCard } from '@/core/account/AccountDeletionCard';
import { LegalLinks } from '@/core/legal';

export const OrganizationDataSettingsView: FC = () => {
  const { showToast } = useApp();
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const placeLabel = getPlaceLabel(industry);
  const customerLabel = labels.customer.singular || getCustomerLabel(industry);
  const contactLabel = labels.contact.singular;
  const staffLabel = labels.staff.singular;
  const feeLabel = getFeeLabel(industry);
  const [uiDensity, setUiDensity] = useUiDensity();

  return (
    <div className={`${DESKTOP_CONTAINERS.content} space-y-6`}>
      {/* 1. 개인 화면 표시 설정 */}
      <SettingsCard
        className="sm:p-6"
        title="화면 밀도"
        icon={<SlidersHorizontal className="w-4 h-4 text-slate-700" />}
        action={
          <SegmentedControl
            value={uiDensity}
            options={[
              { value: 'compact', label: '오밀조밀' },
              { value: 'comfortable', label: '여유롭게' },
            ]}
            onChange={(next) => {
              setUiDensity(next as UiDensity);
              showToast(
                next === 'compact'
                  ? '오밀조밀한 화면 밀도로 전환했습니다.'
                  : '여유로운 화면 밀도로 전환했습니다.',
                'success',
              );
            }}
            aria-label="화면 밀도 선택"
          />
        }
      >
        <p className="text-xs text-slate-500">
          데스크톱 화면의 헤더·사이드바·여백과 테이블 행 간격을 개인 작업 스타일에 맞게 조절합니다.
        </p>
      </SettingsCard>

      {/* 2. 엑셀 데이터 내보내기 */}
      <DataExportCenterCard
        placeLabel={placeLabel}
        customerLabel={customerLabel}
        feeLabel={feeLabel}
      />

      {/* 3. 데이터 백업 및 복원 */}
      <OrganizationBackupCard
        placeLabel={placeLabel}
        customerLabel={customerLabel}
        feeLabel={feeLabel}
      />

      {/* 4. 위험 구역: 사업장 삭제 · 계정 탈퇴 및 법적 안내 */}
      <div className="rounded-2xl border border-rose-200/70 bg-rose-50/30 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-rose-700">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />
          <span>계정 관리 및 위험 구역</span>
        </div>
        <OrganizationDangerZoneCard
          customerLabel={customerLabel}
          contactLabel={contactLabel}
          feeLabel={feeLabel}
          staffLabel={staffLabel}
        />
        <AccountDeletionCard />

        <div className="pt-2">
          <LegalLinks className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-slate-400" />
        </div>
      </div>
    </div>
  );
};

export default OrganizationDataSettingsView;
