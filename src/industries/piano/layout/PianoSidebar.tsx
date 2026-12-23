import { useEffect, type FC } from 'react';
import { registerOmniSearchMenus } from '@/core/search/services/omniSearchRegistry';
import { useApp } from '@/context/AppContext';
import { useModuleLabels } from '@/core/labels';
import { usePermissions } from '@/core/auth/usePermissions';
import { filterNavSections } from '@/core/auth/navUtils';
import { ModuleSidebar } from '@/shared/components/layout/ModuleSidebar';
import { getPianoSidebarSections } from '../config/nav';
import { isPianoNavItemActive } from '../config/navHighlight';
import { usePianoNavigate } from './usePianoNavigate';

export const PianoSidebar: FC = () => {
  const { activeTab, currentUser } = useApp();
  const labels = useModuleLabels();
  const { allowedTabs, roleLabel, roleBadge } = usePermissions();
  const onNavigate = usePianoNavigate();

  const sections = filterNavSections(getPianoSidebarSections(labels), allowedTabs);

  useEffect(() => {
    const menuItems = sections.flatMap((section) =>
      section.items.map((item) => ({
        id: `menu-${item.tab}`,
        category: 'menu' as const,
        title: item.label,
        subtitle: section.title,
        route: item.tab === 'dashboard' ? '/workspace' : `/workspace/${item.tab}`,
      })),
    );
    return registerOmniSearchMenus(menuItems);
  }, [sections]);

  return (
    <ModuleSidebar
      theme="indigo"
      sections={sections}
      activeTab={activeTab}
      onNavigate={onNavigate}
      isItemActive={isPianoNavItemActive}
      user={{ name: currentUser.name, roleLabel, roleBadge }}
      showProfileFooter={false}
    />
  );
};
