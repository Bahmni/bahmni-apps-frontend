import { HeaderSideNavItem } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  IPD_CARE_ICON,
  IPD_CARE_ITEM_ID,
  IPD_CARE_URL,
  WARD_MANAGEMENT_ICON,
  WARD_MANAGEMENT_ITEM_ID,
} from '../constants/app';
import { INPATIENT_ROUTES } from '../constants/routes';
import {
  getSelectedTabId,
  isSafeNavigationTarget,
  toAppPath,
  toRoutePath,
} from '../domain/navigation';
import { useInpatientConfig } from '../providers/inpatientConfig';

const TAB_PATHS = [INPATIENT_ROUTES.queues, INPATIENT_ROUTES.beds] as const;

interface ShellNavigation {
  sideNavItems: HeaderSideNavItem[];
  selectedTabIndex: number;
  handleSideNavItemClick: (itemId: string) => void;
  handleTabChange: (change: { selectedIndex: number }) => void;
}

const useSideNavItems = (): HeaderSideNavItem[] => {
  const { t } = useTranslation();
  const { inpatientConfig } = useInpatientConfig();
  const isIpdCareEnabled = inpatientConfig?.enableIPDFeature === true;

  return useMemo(
    () => [
      ...(isIpdCareEnabled
        ? [
            {
              id: IPD_CARE_ITEM_ID,
              icon: IPD_CARE_ICON,
              label: t('INPATIENT_SHELL_RAIL_IPD_CARE'),
            },
          ]
        : []),
      {
        id: WARD_MANAGEMENT_ITEM_ID,
        icon: WARD_MANAGEMENT_ICON,
        label: t('INPATIENT_SHELL_RAIL_WARD_MANAGEMENT'),
      },
    ],
    [isIpdCareEnabled, t],
  );
};

const useSideNavItemClick = (): ((itemId: string) => void) => {
  const pathname = toRoutePath(useLocation().pathname);
  const navigate = useNavigate();

  return useCallback(
    (itemId: string) => {
      const isInsideWardManagement =
        pathname === INPATIENT_ROUTES.wardManagement ||
        pathname.startsWith(`${INPATIENT_ROUTES.wardManagement}/`);
      if (itemId === WARD_MANAGEMENT_ITEM_ID && !isInsideWardManagement) {
        navigate(toAppPath(INPATIENT_ROUTES.queues));
        return;
      }
      if (
        itemId === IPD_CARE_ITEM_ID &&
        isSafeNavigationTarget(IPD_CARE_URL, globalThis.location.origin)
      ) {
        // Full-page hand-off to the legacy care view; no IPD code is loaded here.
        globalThis.location.assign(IPD_CARE_URL);
      }
    },
    [navigate, pathname],
  );
};

const useTabNavigation = (): Pick<
  ShellNavigation,
  'selectedTabIndex' | 'handleTabChange'
> => {
  const pathname = toRoutePath(useLocation().pathname);
  const navigate = useNavigate();
  const selectedTabIndex =
    getSelectedTabId(pathname) === 'bed-management' ? 1 : 0;

  const handleTabChange = useCallback(
    ({ selectedIndex }: { selectedIndex: number }) => {
      if (selectedIndex !== selectedTabIndex) {
        navigate(toAppPath(TAB_PATHS[selectedIndex]));
      }
    },
    [navigate, selectedTabIndex],
  );

  return { selectedTabIndex, handleTabChange };
};

/**
 * Rail items, tab selection and their navigation for the app layout.
 * Tab selection is derived from the pathname only; a tab switch is a clean navigation (no query);
 * IPD Care is a full-page hand-off to the legacy care view for a safe target (FR-SHELL-007..011).
 */
export const useShellNavigation = (): ShellNavigation => ({
  sideNavItems: useSideNavItems(),
  handleSideNavItemClick: useSideNavItemClick(),
  ...useTabNavigation(),
});
