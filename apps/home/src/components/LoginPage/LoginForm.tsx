import {
  Button,
  InlineNotification,
  PasswordInput,
  RequiredAsterisk,
  TextInput,
} from '@bahmni/design-system';
import {
  type LoginCredentials,
  type ServerTimeZoneMismatch,
  useTranslation,
} from '@bahmni/services';
import { Locked, Login } from '@carbon/icons-react';
import React, { useState } from 'react';
import styles from './styles/LoginForm.module.scss';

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
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [usernameRequired, setUsernameRequired] = useState(false);
  const [passwordRequired, setPasswordRequired] = useState(false);
  // Whether each field was edited since the last submit. A rejected login marks
  // both fields invalid (the server never says which one was wrong), and
  // editing a field is what clears its mark.
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [passwordEdited, setPasswordEdited] = useState(false);

  const credentialsRejected = error === 'invalidCredentials';
  const usernameInvalid =
    usernameRequired || (credentialsRejected && !usernameEdited);
  const passwordInvalid =
    passwordRequired || (credentialsRejected && !passwordEdited);

  // The server never says which of the two was wrong, so a rejected login
  // marks both fields (red border and icon, as in the design) but explains
  // itself once, under the password field.
  let passwordInvalidText: string | undefined;
  if (passwordRequired) {
    passwordInvalidText = t('HOME_LOGIN_PASSWORD_REQUIRED');
  } else if (credentialsRejected && !passwordEdited) {
    passwordInvalidText = t('HOME_LOGIN_ERROR_INVALID_CREDENTIALS');
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const isUsernameMissing = username.trim() === '';
    const isPasswordMissing = password === '';
    setUsernameRequired(isUsernameMissing);
    setPasswordRequired(isPasswordMissing);
    setUsernameEdited(false);
    setPasswordEdited(false);

    if (!isUsernameMissing && !isPasswordMissing) {
      onSubmit({ username: username.trim(), password });
    }
  };

  return (
    <form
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
          title={t('HOME_LOGIN_WARNING_TITLE')}
          subtitle={t('WARNING_SERVER_TIME_ZONE_MISMATCH', {
            serverTime: timeZoneMismatch.serverTime,
            localeTimeZone: timeZoneMismatch.browserTime,
          })}
          testId="login-timezone-warning"
        />
      )}

      <h1 className={styles.title}>{t('HOME_LOGIN_TITLE')}</h1>
      <p className={styles.subtitle}>{t('HOME_LOGIN_SUBTITLE')}</p>

      <div className={styles.field}>
        <TextInput
          id="login-username"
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
          invalid={usernameInvalid}
          invalidText={
            usernameRequired ? t('HOME_LOGIN_USERNAME_REQUIRED') : undefined
          }
          onChange={(event) => {
            setUsername(event.target.value);
            setUsernameRequired(false);
            setUsernameEdited(true);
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
          invalid={passwordInvalid}
          invalidText={passwordInvalidText}
          onChange={(event) => {
            setPassword(event.target.value);
            setPasswordRequired(false);
            setPasswordEdited(true);
          }}
        />
      </div>

      {error === 'generic' && (
        <p
          className={styles.errorText}
          role="alert"
          data-testid="login-error-message"
        >
          {t('HOME_LOGIN_ERROR_GENERIC')}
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
