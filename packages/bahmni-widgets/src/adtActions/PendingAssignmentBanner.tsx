import { Button, InlineNotification } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { ADT_ACTION_IDS, adtTestId } from './constants';
import styles from './styles/PendingAssignmentBanner.module.scss';

export interface PendingAssignmentBannerProps {
  bedNumber: string;
  /** Copy of the partial-failure message (defaults to the admission banner, FR-ADMIT-016). */
  messageKey?: string;
  messageValues?: Record<string, string>;
  retryKey?: string;
  dismissKey?: string;
  /** Stable id (defaults to the admission banner's id). */
  id?: string;
  isPending: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}

/** An ADT write exists but its bed operation does not: a persistent warning with a retry (FR-ADMIT-016, FR-XFER-006). */
export const PendingAssignmentBanner = ({
  bedNumber,
  messageKey = 'INPATIENT_ADMIT_PARTIAL_FAILURE',
  messageValues,
  retryKey = 'INPATIENT_ADMIT_RETRY_ASSIGN',
  dismissKey = 'INPATIENT_ADMIT_DISMISS',
  id = ADT_ACTION_IDS.pendingBanner,
  isPending,
  onRetry,
  onDismiss,
}: PendingAssignmentBannerProps) => {
  const { t } = useTranslation();

  return (
    <div id={id} data-testid={adtTestId(id)} className={styles.banner}>
      <InlineNotification
        kind="warning"
        lowContrast
        hideCloseButton
        role="alert"
        subtitle={t(messageKey, messageValues ?? { bedNumber })}
      />
      <div className={styles.actions}>
        <Button kind="primary" size="sm" disabled={isPending} onClick={onRetry}>
          {t(retryKey)}
        </Button>
        <Button
          kind="tertiary"
          size="sm"
          disabled={isPending}
          onClick={onDismiss}
        >
          {t(dismissKey)}
        </Button>
      </div>
    </div>
  );
};
