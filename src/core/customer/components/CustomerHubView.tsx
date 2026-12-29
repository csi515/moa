import { useMemo, type FC } from 'react';
import { Users } from 'lucide-react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import type { NavTab } from '@/shared/navigation/navigationTypes';
import { usePermissions } from '@/core/auth/usePermissions';
import { getCustomerListTab } from '@/core/industry/industryUi';
import { useModuleLabels } from '@/core/labels';
import { PageHeader, SegmentedControl } from '@/shared/components';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { ParentManagementView } from '@/core/parent/components/ParentManagementView';

type CustomerSegment = 'list' | 'parents';

type EmbeddedView = FC<{ embedded?: boolean }>;

export const CustomerHubView: FC<{
  listView?: EmbeddedView;
  showParentsTab?: boolean;
}> = ({
  listView,
  showParentsTab = true,
}) => {
  const { activeTab, setActiveTab } = useApp();
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const listTab = getCustomerListTab(industry) as NavTab;
  const ListView = listView;
  const customerLabel = labels.customer.singular;
  const contactLabel = labels.contact.singular;

  const segment: CustomerSegment = useMemo(() => {
    if (showParentsTab && activeTab === 'parents') return 'parents';
    return 'list';
  }, [activeTab, showParentsTab]);

  const options = useMemo(() => {
    const opts: { value: CustomerSegment; label: string }[] = [
      { value: 'list', label: customerLabel },
    ];
    if (showParentsTab) {
      opts.push({ value: 'parents', label: contactLabel });
    }
    return opts;
  }, [contactLabel, customerLabel, showParentsTab]);

  const handleChange = (next: CustomerSegment) => {
    if (next === 'parents') setActiveTab('parents');
    else setActiveTab(listTab);
  };

  const body =
    segment === 'parents' ? (
      <ParentManagementView embedded />
    ) : ListView ? (
      <ListView embedded />
    ) : null;

  return (
    <div
      className={`${
        segment === 'list' ? DESKTOP_CONTAINERS.wide : DESKTOP_CONTAINERS.content
      } space-y-4 pb-4`}
    >
      <PageHeader
        density="compact"
        icon={<Users className="w-6 h-6 text-slate-800" />}
        title={`${customerLabel} 관리`}
        description={`등록 ${customerLabel}의 기본 정보, ${contactLabel} 연락처 및 이력 통합 조회`}
        actions={
          options.length > 1 ? (
            <SegmentedControl
              value={segment}
              options={options}
              onChange={handleChange}
              aria-label={`${customerLabel} 메뉴`}
              fullWidth
              className="w-full sm:w-auto min-w-[260px]"
            />
          ) : undefined
        }
      />
      {body}
    </div>
  );
};
