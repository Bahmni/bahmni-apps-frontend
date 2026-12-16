import { InlineNotification, Loading } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAvailableLocales } from '../../hooks/useAvailableLocales';
import { useLogin } from '../../hooks/useLogin';
import { useLoginBranding } from '../../hooks/useLoginBranding';
import { useServerTimeZoneMismatch } from '../../hooks/useServerTimeZoneMismatch';
import { useSessionCheck } from '../../hooks/useSessionCheck';
import { LoginFooter } from './LoginFooter';
import { LoginForm } from './LoginForm';
import { LoginHeader } from './LoginHeader';
import { LoginHelp } from './LoginHelp';
import styles from './styles/LoginPage.module.scss';

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // The lookups are independent, so they run side by side. None of them
  // can reject: branding and the clock check fall back to "nothing to show",
  // a failed session check counts as "not logged in", and a failed locales
  // lookup leaves the language picker on English only.
  const { data: isAuthenticated, isPending: isSessionPending } =
    useSessionCheck();
  const { data: branding } = useLoginBranding();
  const { data: locales } = useAvailableLocales();
  const { data: timeZoneMismatch = null } = useServerTimeZoneMismatch();
  const { login, isLoggingIn, error, failedAttempts } = useLogin(locales);
  // A configured image that cannot be loaded falls back to the plain
  // background. Remembering the failing URL, rather than a flag, lets a new
  // URL get its own attempt.
  const [failedBackgroundUrl, setFailedBackgroundUrl] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // An already-authenticated user keeps seeing the spinner while redirecting.
  const isCheckingSession = isSessionPending || isAuthenticated === true;

  const showSpinner = isCheckingSession || isLoggingIn;

  const backgroundImage = branding?.backgroundImage;
  const showBackground =
    backgroundImage !== undefined && failedBackgroundUrl !== backgroundImage;

  return (
    <div className={styles.page}>
      <LoginHeader logoUrl={branding?.logo} locales={locales} />
      <main
        className={`${styles.main} ${showBackground ? styles.mainWithBackground : ''}`}
      >
        {showBackground && (
          <img
            className={styles.backgroundImage}
            src={backgroundImage}
            alt=""
            aria-hidden="true"
            data-testid="login-background-image"
            onError={() => setFailedBackgroundUrl(backgroundImage)}
          />
        )}
        {timeZoneMismatch && !isCheckingSession && (
          <InlineNotification
            className={styles.notification}
            kind="warning"
            lowContrast
            hideCloseButton
            title={t('HOME_LOGIN_TIMEZONE_WARNING_TITLE')}
            subtitle={t('HOME_LOGIN_TIMEZONE_WARNING_MESSAGE')}
            testId="login-timezone-warning"
          />
        )}
        <div className={styles.centered}>
          <div
            className={`${styles.card} ${isCheckingSession ? styles.cardChecking : ''}`}
            aria-busy={showSpinner}
            data-testid="login-card"
          >
            {!isCheckingSession && (
              <div className={isLoggingIn ? styles.formHidden : undefined}>
                <LoginForm
                  onSubmit={login}
                  error={error}
                  failedAttempts={failedAttempts}
                  isSubmitting={isLoggingIn}
                />
              </div>
            )}
            {showSpinner && (
              <div className={styles.spinner}>
                <Loading
                  withOverlay={false}
                  description={t('HOME_LOGIN_LOADING')}
                  testId="login-spinner"
                />
              </div>
            )}
          </div>
          <div className={styles.helpSlot}>
            <LoginHelp
              helpLinkUrl={branding?.helpLinkUrl}
              adminLinkUrl={branding?.adminLinkUrl}
            />
          </div>
        </div>
      </main>
      <LoginFooter />
    </div>
  );
};
