import { useTranslation } from '@bahmni/services';
import React from 'react';
import styles from '../LoginPage/styles/LoginPage.module.scss';

/**
 * The "Don't see your location? Contact your administrator." line below the
 * card, in the same slot and style as the login page's help line (AC 11:
 * always visible, in every state of the page).
 */
export const LocationHelp: React.FC = () => {
  const { t } = useTranslation();

  return (
    <p className={styles.help} data-testid="location-help">
      {t('HOME_LOCATION_HELP_TEXT')}
    </p>
  );
};
