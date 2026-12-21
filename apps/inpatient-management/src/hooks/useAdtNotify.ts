import { useTranslation } from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { useCallback } from 'react';
import { NOTIFICATION_TIMEOUT_MS } from '../constants/admit';
import { mapInpatientError } from '../domain/errors';

export type AdtNotificationType = 'error' | 'warning' | 'success' | 'info';

/**
 * Notifications of the transfer and discharge chains (spec 007 §5.5): success and info disappear after 4 s, errors
 * and warnings stay until dismissed; a generic message is followed by the server's own explanation when present.
 */
export const useAdtNotify = () => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();

  const notify = useCallback(
    (type: AdtNotificationType, titleKey: string, message: string) =>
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

  const notifyFailure = useCallback(
    (error: unknown, titleKey: string, genericKey: string) => {
      const { serverMessage } = mapInpatientError(error);
      const message = t(genericKey);
      notify(
        'error',
        titleKey,
        serverMessage ? `${message} (${serverMessage})` : message,
      );
    },
    [notify, t],
  );

  return { notify, notifyFailure };
};
