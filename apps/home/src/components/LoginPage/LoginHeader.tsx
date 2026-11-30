import { useTranslation } from '@bahmni/services';
import React from 'react';
import styles from './styles/LoginHeader.module.scss';

export interface LoginHeaderProps {
  logoUrl: string;
}

export const LoginHeader: React.FC<LoginHeaderProps> = ({ logoUrl }) => {
  const { t } = useTranslation();

  return (
    <header className={styles.header} data-testid="login-header">
      <div className={styles.brand}>
        <img
          className={styles.logo}
          src={logoUrl}
          alt={t('HOME_LOGIN_LOGO_ALT')}
        />
        <span className={styles.divider} aria-hidden="true" />
        <span className={styles.tagline}>{t('HOME_LOGIN_HEADER_TEXT')}</span>
      </div>
    </header>
  );
};
