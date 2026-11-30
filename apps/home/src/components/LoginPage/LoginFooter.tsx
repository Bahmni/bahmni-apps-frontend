import { useTranslation } from '@bahmni/services';
import React from 'react';
import styles from './styles/LoginFooter.module.scss';

export const LoginFooter: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className={styles.footer} data-testid="login-footer">
      <span>{t('HOME_LOGIN_FOOTER_BRAND')}</span>
      <span>{t('HOME_LOGIN_FOOTER_NOTICE')}</span>
    </footer>
  );
};
