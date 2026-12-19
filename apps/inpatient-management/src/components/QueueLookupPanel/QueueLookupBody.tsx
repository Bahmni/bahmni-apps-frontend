import { SkeletonPlaceholder } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import {
  QUEUE_LOADING_TEST_ID,
  QUEUE_SKELETON_KEYS,
} from '../../constants/queue';
import type { QueueRowView } from '../../domain/mapQueueRow';
import { QueueTileList } from '../QueueTileList';
import { QueueLoadError } from './QueueLoadError';
import styles from './styles/QueueLookupPanel.module.scss';

interface QueueLookupBodyProps {
  isPending: boolean;
  isError: boolean;
  /** The request has answered at least once (an empty answer counts). */
  hasData: boolean;
  rows: QueueRowView[];
  filteredRows: QueueRowView[];
  showExtraId: boolean;
  onRetry: () => void;
  onOpen: (row: QueueRowView) => void;
}

/** The state of one lookup queue below its filter: skeletons, error + Retry, empty, no match or the tiles. */
export const QueueLookupBody = ({
  isPending,
  isError,
  hasData,
  rows,
  filteredRows,
  showExtraId,
  onRetry,
  onOpen,
}: QueueLookupBodyProps) => {
  const { t } = useTranslation();

  if (isPending) {
    return (
      <div
        className={styles.skeletons}
        aria-busy="true"
        data-testid={QUEUE_LOADING_TEST_ID}
      >
        {QUEUE_SKELETON_KEYS.map((key) => (
          <SkeletonPlaceholder key={key} className={styles.skeleton} />
        ))}
      </div>
    );
  }
  if (isError && !hasData) {
    return <QueueLoadError onRetry={onRetry} />;
  }
  if (rows.length === 0) {
    return (
      <p role="status" className={styles.message}>
        {t('INPATIENT_QUEUE_EMPTY')}
      </p>
    );
  }
  if (filteredRows.length === 0) {
    return (
      <p role="status" className={styles.message}>
        {t('INPATIENT_QUEUE_FILTER_NO_MATCH')}
      </p>
    );
  }
  return (
    <QueueTileList
      rows={filteredRows}
      showExtraId={showExtraId}
      onOpen={onOpen}
    />
  );
};
