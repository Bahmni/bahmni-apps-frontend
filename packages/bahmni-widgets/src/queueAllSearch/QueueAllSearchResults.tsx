import { useTranslation } from '@bahmni/services';
import type { QueueTileRow } from '../queueLookup/models';
import { QueueTileList } from '../queueTileList';
import styles from './styles/QueueAllSearch.module.scss';

interface QueueAllSearchResultsProps<Row extends QueueTileRow> {
  rows: Row[];
  /** A search has answered successfully (an empty answer shows "No results found"). */
  isSuccess: boolean;
  /** The only result is being opened, so no tile is shown for it. */
  isOpeningSingleRow: boolean;
  showExtraId: boolean;
  onOpen: (row: Row) => void;
}

/** What the "All" search found: "No results found" or the patients as tiles. */
export const QueueAllSearchResults = <Row extends QueueTileRow>({
  rows,
  isSuccess,
  isOpeningSingleRow,
  showExtraId,
  onOpen,
}: QueueAllSearchResultsProps<Row>) => {
  const { t } = useTranslation();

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
    <QueueTileList rows={rows} showExtraId={showExtraId} onOpen={onOpen} />
  );
};
