import {
  Button,
  InlineNotification,
  PasswordInput,
  RequiredAsterisk,
  TextInput,
} from '@bahmni/design-system';
import {
  formatBrowserDateTimeWithZone,
  type LoginCredentials,
  type ServerTimeZoneMismatch,
  useTranslation,
} from '@bahmni/services';
import { Locked, Login } from '@carbon/icons-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import styles from './styles/LoginForm.module.scss';

const USERNAME_FIELD_ID = 'login-username';

export type LoginError = 'invalidCredentials' | 'generic';

export interface LoginFormProps {
  onSubmit: (credentials: LoginCredentials) => void;
  error: LoginError | null;
  timeZoneMismatch: ServerTimeZoneMismatch | null;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSubmit,
  error,
  timeZoneMismatch,
}) => {
  const { t } = useTranslation();
  // Fixed when the warning appears, so the shown time doesn't tick on re-render.
  const browserTime = useMemo(
    () => (timeZoneMismatch ? formatBrowserDateTimeWithZone() : ''),
    [timeZoneMismatch],
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [usernameRequired, setUsernameRequired] = useState(false);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // The form is hidden while the request runs, which drops keyboard focus to
  // the page. Once a rejected attempt brings the form back, focus returns to
  // the first field so the user can retype from the top.
  useEffect(() => {
    if (error) {
      (
        formRef.current?.elements.namedItem(
          USERNAME_FIELD_ID,
        ) as HTMLInputElement | null
      )?.focus();
    }
  }, [error]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const isUsernameMissing = username.trim() === '';
    const isPasswordMissing = password === '';
    setUsernameRequired(isUsernameMissing);
    setPasswordRequired(isPasswordMissing);

    if (!isUsernameMissing && !isPasswordMissing) {
      onSubmit({ username: username.trim(), password });
    }
  };

  return (
    <form
      ref={formRef}
      className={styles.form}
      onSubmit={handleSubmit}
      noValidate
      data-testid="login-form"
    >
      {timeZoneMismatch && (
        <InlineNotification
          className={styles.notification}
          kind="warning"
          lowContrast
          hideCloseButton
          title={t('HOME_LOGIN_TIMEZONE_WARNING_TITLE')}
          subtitle={t('HOME_LOGIN_TIMEZONE_WARNING_MESSAGE', {
            serverTime: timeZoneMismatch.serverTime,
            localeTimeZone: browserTime,
          })}
          testId="login-timezone-warning"
        />
      )}

      <h1 className={styles.title}>{t('HOME_LOGIN_TITLE')}</h1>
      <p className={styles.subtitle}>{t('HOME_LOGIN_SUBTITLE')}</p>

      <div className={styles.field}>
        <TextInput
          id={USERNAME_FIELD_ID}
          testId="login-username"
          size="lg"
          autoFocus
          required
          autoComplete="username"
          labelText={
            <>
              {t('HOME_LOGIN_USERNAME_LABEL')} <RequiredAsterisk />
            </>
          }
          value={username}
          invalid={usernameRequired}
          invalidText={
            usernameRequired ? t('HOME_LOGIN_USERNAME_REQUIRED') : undefined
          }
          onChange={(event) => {
            setUsername(event.target.value);
            setUsernameRequired(false);
          }}
        />
      </div>

      <div className={styles.field}>
        <PasswordInput
          id="login-password"
          testId="login-password"
          size="lg"
          required
          autoComplete="current-password"
          labelText={
            <>
              {t('HOME_LOGIN_PASSWORD_LABEL')} <RequiredAsterisk />
            </>
          }
          showPasswordLabel={t('HOME_LOGIN_SHOW_PASSWORD')}
          hidePasswordLabel={t('HOME_LOGIN_HIDE_PASSWORD')}
          value={password}
          invalid={passwordRequired}
          invalidText={
            passwordRequired ? t('HOME_LOGIN_PASSWORD_REQUIRED') : undefined
          }
          onChange={(event) => {
            setPassword(event.target.value);
            setPasswordRequired(false);
          }}
        />
      </div>

      {error && (
        <p
          className={styles.errorText}
          role="alert"
          data-testid="login-error-message"
        >
          {error === 'invalidCredentials'
            ? t('HOME_LOGIN_ERROR_INVALID_CREDENTIALS')
            : t('HOME_LOGIN_ERROR_GENERIC')}
        </p>
      )}

      <Button
        className={styles.submit}
        type="submit"
        kind="primary"
        size="lg"
        renderIcon={Login}
        testId="login-submit"
      >
        {t('HOME_LOGIN_SUBMIT')}
      </Button>

      <p className={styles.privacy}>
        <Locked size={16} aria-hidden="true" />
        <span>{t('HOME_LOGIN_PRIVACY_NOTICE')}</span>
      </p>
    </form>
  );
};
