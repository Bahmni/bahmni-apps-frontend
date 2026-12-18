import { useTranslation } from '@bahmni/services';
import { useMemo } from 'react';
import {
  WARD_MANAGEMENT_ICON,
  WARD_MANAGEMENT_ITEM_ID,
} from '../../constants/app';
import { AppChrome } from '../AppChrome';
import styles from './styles/GuardPanel.module.scss';

interface GuardPanelProps {
  id: string;
  testId: string;
  titleKey: string;
  messageKey: string;
}

/**
 * Blocked-state layout (access denied, check failed, no provider): header, breadcrumbs and an inert rail
 * around a visually hidden polite live region, as `apps/admin` PrivilegeGuard does.
 */
export const GuardPanel = ({
  id,
  testId,
  titleKey,
  messageKey,
}: GuardPanelProps) => {
  const { t } = useTranslation();

  const sideNavItems = useMemo(
    () => [
      {
        id: WARD_MANAGEMENT_ITEM_ID,
        icon: WARD_MANAGEMENT_ICON,
        label: t('INPATIENT_SHELL_RAIL_WARD_MANAGEMENT'),
      },
    ],
    [t],
  );

  return (
    <AppChrome
      sideNavItems={sideNavItems}
      activeSideNavItemId={WARD_MANAGEMENT_ITEM_ID}
    >
      <div
        id={id}
        data-testid={testId}
        className={styles.visuallyHidden}
        role="status"
        aria-live="polite"
      >
        <p>{t(titleKey)}</p>
        <p>{t(messageKey)}</p>
      </div>
    </AppChrome>
  );
};
