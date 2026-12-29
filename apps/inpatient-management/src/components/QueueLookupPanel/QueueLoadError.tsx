import { Button, InlineNotification } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { QUEUE_LOAD_ERROR_TEST_ID } from '../../constants/queue';
import styles from './styles/QueueLoadError.module.scss';

interface QueueLoadErrorProps {
  onRetry: () => void;
}

/** A queue whose request failed and that has no rows to show: the alert and Retry for this queue only (FR-QUEUE-015). */
export const QueueLoadError = ({ onRetry }: QueueLoadErrorProps) => {
  const { t } = useTranslation();

  return (
    <div className={styles.error} data-testid={QUEUE_LOAD_ERROR_TEST_ID}>
      <InlineNotification
        kind="error"
        role="alert"
        lowContrast
        hideCloseButton
        title={t('INPATIENT_DATA_ERROR_TITLE')}
        subtitle={t('INPATIENT_QUEUE_LOAD_ERROR')}
      />
      <Button kind="tertiary" onClick={onRetry}>
        {t('INPATIENT_DATA_RETRY')}
      </Button>
    </div>
  );
};
