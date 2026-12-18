import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useRef } from 'react';
import { Outlet } from 'react-router';
import { WARD_MANAGEMENT_ITEM_ID } from '../../constants/app';
import { useFocusOnRouteChange } from '../../hooks/useFocusOnRouteChange';
import { useShellNavigation } from '../../hooks/useShellNavigation';
import { BedViewModeProvider } from '../../providers/bedViewMode';
import { AppChrome } from '../AppChrome';
import { ErrorBoundary } from '../ErrorBoundary';
import styles from './styles/AppLayout.module.scss';

/**
 * Layout route of the app: rail, Ward Management heading, route-driven tabs and the routed page.
 * Tab selection is derived from the pathname only; switching tabs is a clean navigation (no query).
 */
export const AppLayout = () => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useFocusOnRouteChange(headingRef);
  const {
    sideNavItems,
    selectedTabIndex,
    handleSideNavItemClick,
    handleTabChange,
  } = useShellNavigation();

  return (
    <AppChrome
      sideNavItems={sideNavItems}
      activeSideNavItemId={WARD_MANAGEMENT_ITEM_ID}
      onSideNavItemClick={handleSideNavItemClick}
    >
      <h1 ref={headingRef} tabIndex={-1} className={styles.heading}>
        {t('INPATIENT_SHELL_RAIL_WARD_MANAGEMENT')}
      </h1>
      <Tabs
        selectedIndex={selectedTabIndex}
        onChange={handleTabChange}
        testId="inpatient-shell-tabs-test-id"
      >
        <TabList aria-label={t('INPATIENT_SHELL_TABS_ARIA')}>
          <Tab>{t('INPATIENT_SHELL_TAB_PATIENT_QUEUES')}</Tab>
          <Tab>{t('BED_MANAGEMENT_KEY')}</Tab>
        </TabList>
        <TabPanels>
          <TabPanel className={styles.emptyPanel} />
          <TabPanel className={styles.emptyPanel} />
        </TabPanels>
      </Tabs>
      <BedViewModeProvider>
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </BedViewModeProvider>
    </AppChrome>
  );
};
