import { useTranslation } from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { useCallback } from 'react';
import { mapInpatientError } from '../domain/errors';

/**
 * Shared `onError` of the mutation hooks: exactly one localized notification per failure, with the server's own
 * explanation (at most 200 characters) appended when the response had one. Queries never toast (FR-DATA-031).
 */
export const useMutationErrorNotification = () => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();

  return useCallback(
    (error: unknown) => {
      const { messageKey, serverMessage } = mapInpatientError(error);
      addNotification({
        type: 'error',
        title: t('INPATIENT_DATA_ERROR_TITLE'),
        message: serverMessage
          ? `${t(messageKey)} (${serverMessage})`
          : t(messageKey),
      });
    },
    [addNotification, t],
  );
};
