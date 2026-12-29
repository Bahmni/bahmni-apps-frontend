import { BaseLayout, Header, HeaderSideNavItem } from '@bahmni/design-system';
import { BAHMNI_HOME_PATH, useTranslation } from '@bahmni/services';
import { UserGlobalAction } from '@bahmni/widgets';
import { ReactNode, useMemo } from 'react';
import styles from './styles/AppChrome.module.scss';

interface AppChromeProps {
  sideNavItems: HeaderSideNavItem[];
  activeSideNavItemId: string | null;
  /** Omitted for an inert rail (blocked states): the header then ignores rail clicks. */
  onSideNavItemClick?: (itemId: string) => void;
  children: ReactNode;
}

/** Header (breadcrumbs, user menu, rail) and the main landmark shared by the app and its blocked states. */
export const AppChrome = ({
  sideNavItems,
  activeSideNavItemId,
  onSideNavItemClick,
  children,
}: AppChromeProps) => {
  const { t } = useTranslation();

  const breadcrumbItems = useMemo(
    () => [
      {
        id: 'home',
        label: t('INPATIENT_SHELL_BREADCRUMB_HOME'),
        href: BAHMNI_HOME_PATH,
      },
      {
        id: 'inpatient-management',
        label: t('INPATIENT_SHELL_BREADCRUMB_APP'),
        isCurrentPage: true,
      },
    ],
    [t],
  );

  return (
    <BaseLayout
      header={
        <Header
          breadcrumbItems={breadcrumbItems}
          userMenu={<UserGlobalAction />}
          sideNavItems={sideNavItems}
          activeSideNavItemId={activeSideNavItemId}
          onSideNavItemClick={onSideNavItemClick}
          sideNavAriaLabel={t('INPATIENT_SHELL_SIDE_NAV_ARIA')}
        />
      }
      main={
        <main
          id="inpatient-main"
          data-testid="inpatient-main-test-id"
          className={styles.main}
        >
          {children}
        </main>
      }
    />
  );
};
