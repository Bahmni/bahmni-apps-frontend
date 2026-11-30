import { Link, Loading } from '@bahmni/design-system';
import {
  getLoginBranding,
  getServerTimeZoneMismatch,
  isSessionAuthenticated,
  login,
  LOGIN_INVALID_CREDENTIALS_ERROR_KEY,
  type LoginBranding,
  type LoginCredentials,
  type ServerTimeZoneMismatch,
  useTranslation,
} from '@bahmni/services';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { DEFAULT_LOGIN_LOGO_URL } from '../../constants/app';
import { LoginFooter } from './LoginFooter';
import { LoginForm, type LoginError } from './LoginForm';
import { LoginHeader } from './LoginHeader';
import styles from './styles/LoginPage.module.scss';

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);
  const [branding, setBranding] = useState<LoginBranding | null>(null);
  const [timeZoneMismatch, setTimeZoneMismatch] =
    useState<ServerTimeZoneMismatch | null>(null);

  // The three lookups are independent, so they run side by side. None of them
  // can reject: branding and the clock check fall back to "nothing to show",
  // and a failed session check counts as "not logged in".
  useEffect(() => {
    let cancelled = false;

    void isSessionAuthenticated().then((authenticated) => {
      if (cancelled) return;
      if (authenticated) {
        navigate('/', { replace: true });
      } else {
        setIsCheckingSession(false);
      }
    });
    void getLoginBranding().then((result) => {
      if (!cancelled) setBranding(result);
    });
    void getServerTimeZoneMismatch().then((result) => {
      if (!cancelled) setTimeZoneMismatch(result);
    });

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const handleLogin = async (credentials: LoginCredentials) => {
    setError(null);
    setIsLoggingIn(true);
    try {
      await login(credentials);
      navigate('/');
    } catch (loginError) {
      setError(
        loginError instanceof Error &&
          loginError.message === LOGIN_INVALID_CREDENTIALS_ERROR_KEY
          ? 'invalidCredentials'
          : 'generic',
      );
      setIsLoggingIn(false);
    }
  };

  const showSpinner = isCheckingSession || isLoggingIn;

  return (
    <div className={styles.page}>
      <LoginHeader logoUrl={branding?.logo ?? DEFAULT_LOGIN_LOGO_URL} />
      <main className={styles.main}>
        <div
          className={`${styles.card} ${isCheckingSession ? styles.cardChecking : ''}`}
          aria-busy={showSpinner}
          data-testid="login-card"
        >
          {!isCheckingSession && (
            <div className={isLoggingIn ? styles.formHidden : undefined}>
              <LoginForm
                onSubmit={(credentials) => void handleLogin(credentials)}
                error={error}
                timeZoneMismatch={timeZoneMismatch}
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
        <p className={styles.help}>
          {t('HOME_LOGIN_HELP_PROMPT')}{' '}
          {branding?.helpLinkUrl ? (
            <Link
              href={branding.helpLinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              testId="login-help-link"
            >
              {t('HOME_LOGIN_HELP_CONTACT')}
            </Link>
          ) : (
            t('HOME_LOGIN_HELP_CONTACT')
          )}
        </p>
      </main>
      <LoginFooter />
    </div>
  );
};
