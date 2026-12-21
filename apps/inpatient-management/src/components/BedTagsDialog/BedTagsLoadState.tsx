import {
  Button,
  InlineNotification,
  SkeletonText,
} from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { BED_TAG_TEST_IDS } from '../../constants/bedTags';
import styles from './styles/BedTagsDialog.module.scss';

interface BedTagsLoadStateProps {
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
}

/**
 * What the dialog shows instead of the picker while the tag list is not available (FR-TAG-019, R-22): a loading state,
 * or "Could not load bed tags." with Retry for every failure, including a 403 for a user without `Get Bed Tags`.
 */
export const BedTagsLoadState = ({
  isPending,
  isError,
  onRetry,
}: BedTagsLoadStateProps) => {
  const { t } = useTranslation();

  if (isPending) {
    return (
      <div data-testid={BED_TAG_TEST_IDS.loading} aria-busy="true">
        <p className={styles.status} role="status">
          {t('INPATIENT_TAG_LOADING')}
        </p>
        <SkeletonText width="70%" />
        <SkeletonText width="40%" />
      </div>
    );
  }
  if (!isError) return null;
  return (
    <div data-testid={BED_TAG_TEST_IDS.loadError}>
      <InlineNotification
        kind="error"
        role="alert"
        lowContrast
        hideCloseButton
        subtitle={t('INPATIENT_TAG_LOAD_ERROR')}
      />
      <Button kind="tertiary" size="sm" onClick={onRetry}>
        {t('INPATIENT_DATA_RETRY')}
      </Button>
    </div>
  );
};
