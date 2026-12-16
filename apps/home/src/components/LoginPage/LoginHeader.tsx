import { type LocaleInfo, useTranslation } from '@bahmni/services';
import React, { useState } from 'react';
import { LanguageSelector } from './LanguageSelector';
import styles from './styles/LoginHeader.module.scss';

export interface LoginHeaderProps {
  /** From the branding config; without one the header shows only the tagline. */
  logoUrl?: string;
  /** From the locale lookup; without any the language selector is left out. */
  locales?: LocaleInfo[];
}

export const LoginHeader: React.FC<LoginHeaderProps> = ({
  logoUrl,
  locales,
}) => {
  const { t } = useTranslation();
  // A configured logo that cannot be loaded would otherwise show a
  // broken-image icon. Remembering the failing URL, rather than a flag, lets a new logoUrl
  // get its own attempt.
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  return (
    <header className={styles.header} data-testid="login-header">
      <div className={styles.brand}>
        {logoUrl && failedLogoUrl !== logoUrl && (
          <>
            <img
              className={styles.logo}
              src={logoUrl}
              alt={t('HOME_LOGIN_LOGO_ALT')}
              onError={() => setFailedLogoUrl(logoUrl)}
            />
            <span className={styles.divider} aria-hidden="true" />
          </>
        )}
        <span className={styles.tagline}>{t('HOME_LOGIN_HEADER_TEXT')}</span>
      </div>
      <LanguageSelector locales={locales} />
    </header>
  );
};
