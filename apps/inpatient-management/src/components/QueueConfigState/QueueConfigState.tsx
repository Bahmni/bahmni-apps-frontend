import { Button, InlineNotification, Loading } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import {
  QUEUE_CONFIG_ERROR_TEST_ID,
  QUEUE_CONFIG_LOADING_TEST_ID,
  QUEUE_NONE_AVAILABLE_TEST_ID,
} from '../../constants/queue';
import styles from './styles/QueueConfigState.module.scss';

export type QueueConfigStateKind = 'loading' | 'error' | 'none';

interface QueueConfigStateProps {
  kind: QueueConfigStateKind;
  /** Reloads the queue definitions only (the error state). */
  onRetry: () => void;
}

/** The page body while the queue definitions load, fail to load, or leave the user no permitted queue (FR-QUEUE-001). */
export const QueueConfigState = ({ kind, onRetry }: QueueConfigStateProps) => {
  const { t } = useTranslation();

  if (kind === 'loading') {
    return (
      <div className={styles.centered}>
        <Loading
          withOverlay={false}
          description={t('INPATIENT_QUEUE_CONFIG_LOADING')}
          testId={QUEUE_CONFIG_LOADING_TEST_ID}
        />
      </div>
    );
  }
  if (kind === 'error') {
    return (
      <div className={styles.message} data-testid={QUEUE_CONFIG_ERROR_TEST_ID}>
        <InlineNotification
          kind="error"
          role="alert"
          lowContrast
          hideCloseButton
          title={t('INPATIENT_DATA_ERROR_TITLE')}
          subtitle={t('INPATIENT_QUEUE_CONFIG_ERROR')}
        />
        <Button kind="tertiary" onClick={onRetry}>
          {t('INPATIENT_DATA_RETRY')}
        </Button>
      </div>
    );
  }
  return (
    <p
      role="status"
      className={styles.none}
      data-testid={QUEUE_NONE_AVAILABLE_TEST_ID}
    >
      {t('INPATIENT_QUEUE_NONE_AVAILABLE')}
    </p>
  );
};
