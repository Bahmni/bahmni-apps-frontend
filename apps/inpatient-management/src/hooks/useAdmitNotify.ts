import { useTranslation } from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { useCallback } from 'react';
import {
  ADMIT_ERROR_TITLE_KEY,
  NOTIFICATION_TIMEOUT_MS,
} from '../constants/admit';
import { mapInpatientError } from '../domain/errors';

type AdmitNotificationType = 'error' | 'warning' | 'success' | 'info';

/**
 * Raises the notifications of the admission (FR-ADMIT-020, contract section 6): success and info disappear after
 * 4 s, errors and warnings stay until dismissed (DEF-ADMIT-17).
 */
export const useAdmitNotify = () => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();

  const notify = useCallback(
    (type: AdmitNotificationType, titleKey: string, message: string) =>
      addNotification({
        type,
        title: t(titleKey),
        message,
        ...(type === 'success' || type === 'info'
          ? { timeout: NOTIFICATION_TIMEOUT_MS }
          : {}),
      }),
    [addNotification, t],
  );
  const notifyError = useCallback(
    (message: string) => notify('error', ADMIT_ERROR_TITLE_KEY, message),
    [notify],
  );

  /** The generic admission error with the server's own explanation after it when the response had one (AD-12 b, FR-ADMIT-015). */
  const notifyFailure = useCallback(
    (error: unknown) => {
      const { serverMessage } = mapInpatientError(error);
      const message = t('INPATIENT_ADMIT_ERROR_GENERIC');
      notifyError(serverMessage ? `${message} (${serverMessage})` : message);
    },
    [notifyError, t],
  );

  return { notify, notifyError, notifyFailure };
};
