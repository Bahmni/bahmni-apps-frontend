import { useTranslation } from '@bahmni/services';
import type { QueueRowView } from '../../domain/mapQueueRow';
import { useInpatientConfig } from '../../providers/inpatientConfig';
import { QueueTileList } from '../QueueTileList';
import styles from './styles/QueueAllSearch.module.scss';

interface QueueAllSearchResultsProps {
  rows: QueueRowView[];
  /** A search has answered successfully (an empty answer shows "No results found"). */
  isSuccess: boolean;
  /** The only result is being opened, so no tile is shown for it. */
  isOpeningSingleRow: boolean;
  onOpen: (row: QueueRowView) => void;
}

/** What the "All" search found: "No results found" or the patients as tiles. */
export const QueueAllSearchResults = ({
  rows,
  isSuccess,
  isOpeningSingleRow,
  onOpen,
}: QueueAllSearchResultsProps) => {
  const { t } = useTranslation();
  const { inpatientConfig } = useInpatientConfig();

  if (isSuccess && rows.length === 0) {
    return (
      <p role="status" className={styles.noResults}>
        {t('NO_RESULTS_FOUND')}
      </p>
    );
  }
  if (rows.length === 0 || isOpeningSingleRow) {
    return null;
  }
  return (
    <QueueTileList
      rows={rows}
      showExtraId={inpatientConfig?.preferExtraIdInSearchResults === true}
      onOpen={onOpen}
    />
  );
};
