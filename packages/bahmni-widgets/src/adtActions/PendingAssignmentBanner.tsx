import { Button, InlineNotification } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { ADT_ACTION_IDS, adtTestId } from './constants';
import styles from './styles/PendingAssignmentBanner.module.scss';

export interface PendingAssignmentBannerProps {
  bedNumber: string;
  isPending: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}

/** The admission exists but its bed does not: a persistent warning with "Retry bed assignment" (FR-ADMIT-016, 027). */
export const PendingAssignmentBanner = ({
  bedNumber,
  isPending,
  onRetry,
  onDismiss,
}: PendingAssignmentBannerProps) => {
  const { t } = useTranslation();

  return (
    <div
      id={ADT_ACTION_IDS.pendingBanner}
      data-testid={adtTestId(ADT_ACTION_IDS.pendingBanner)}
      className={styles.banner}
    >
      <InlineNotification
        kind="warning"
        lowContrast
        hideCloseButton
        role="alert"
        subtitle={t('INPATIENT_ADMIT_PARTIAL_FAILURE', { bedNumber })}
      />
      <div className={styles.actions}>
        <Button kind="primary" size="sm" disabled={isPending} onClick={onRetry}>
          {t('INPATIENT_ADMIT_RETRY_ASSIGN')}
        </Button>
        <Button
          kind="tertiary"
          size="sm"
          disabled={isPending}
          onClick={onDismiss}
        >
          {t('INPATIENT_ADMIT_DISMISS')}
        </Button>
      </div>
    </div>
  );
};
