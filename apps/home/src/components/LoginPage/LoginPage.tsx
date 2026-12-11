import { InlineNotification, Loading } from '@bahmni/design-system';
import { LOCATION_ROUTE_PATH, useTranslation } from '@bahmni/services';
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router';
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
  // The three lookups are independent, so they run side by side. None of them
  // can reject: branding and the clock check fall back to "nothing to show",
  // and a failed session check counts as "not logged in".
  const { data: isAuthenticated, isPending: isSessionPending } =
    useSessionCheck();
  const { data: branding } = useLoginBranding();
  const { data: timeZoneMismatch = null } = useServerTimeZoneMismatch();
  const { login, isLoggingIn, error, failedAttempts } = useLogin();

  useEffect(() => {
    // The location page decides from there whether the session already has a
    // location and forwards to Home itself (AC 15).
    if (isAuthenticated) {
      navigate(LOCATION_ROUTE_PATH, { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // An already-authenticated user keeps seeing the spinner while redirecting.
  const isCheckingSession = isSessionPending || isAuthenticated === true;

  const showSpinner = isCheckingSession || isLoggingIn;

  return (
    <div className={styles.page}>
      <LoginHeader logoUrl={branding?.logo} />
      <main className={styles.main}>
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
