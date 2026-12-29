import { Button, InlineNotification } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { mapInpatientError } from '../../domain/errors';
import styles from './styles/WardDataError.module.scss';

interface WardDataErrorProps {
  error: unknown;
  /** Unique per use: the list and the detail panel can show together after a failed refetch. */
  testId: string;
  onRetry: () => void;
}

/** Localized failure of a ward query; Retry only for the kinds a retry can fix (never for 403). */
export const WardDataError = ({
  error,
  onRetry,
  testId,
}: WardDataErrorProps) => {
  const { t } = useTranslation();
  const { messageKey, retryable } = mapInpatientError(error);

  return (
    <div className={styles.error} data-testid={testId}>
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title={t('INPATIENT_DATA_ERROR_TITLE')}
        subtitle={t(messageKey)}
      />
      {retryable && (
        <Button kind="tertiary" onClick={onRetry}>
          {t('INPATIENT_DATA_RETRY')}
        </Button>
      )}
    </div>
  );
};
