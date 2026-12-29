import { Button, InlineLoading, TextInput } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useState } from 'react';
import type { QueueTileRow } from '../queueLookup/models';
import { QueueAllSearchResults } from './QueueAllSearchResults';
import styles from './styles/QueueAllSearch.module.scss';

export interface QueueAllSearchProps<Row extends QueueTileRow = QueueTileRow> {
  /** DOM id of the search input. */
  inputId: string;
  /** Already translated placeholder; it is also the accessible name of the (label-less) input. */
  placeholder: string;
  /** The patients found by the last search, in server order. */
  rows: Row[];
  /** A search is in flight: the Search button is disabled and the Searching indicator shows. */
  isPending: boolean;
  /** A search has answered successfully (an empty answer shows "No results found"). */
  isSuccess: boolean;
  /** The only result is being opened, so no tile is shown for it. */
  isOpeningSingleRow: boolean;
  /** Show `extraIdentifier` instead of `identifier` on the tiles. */
  showExtraId: boolean;
  /** Called with the trimmed term when the form is submitted with a non-empty term. */
  onSearch: (term: string) => void;
  onOpen: (row: Row) => void;
}

/**
 * The "All" queue: a search box over every patient and its results as tiles. The typed term lives only while this
 * panel is mounted (leaving the tab clears it, FR-QUEUE-024). Exactly one result that can be opened is opened at
 * once by the host; anything else is shown as tiles (FR-QUEUE-023).
 */
export const QueueAllSearch = <Row extends QueueTileRow>({
  inputId,
  placeholder,
  rows,
  isPending,
  isSuccess,
  isOpeningSingleRow,
  showExtraId,
  onSearch,
  onOpen,
}: QueueAllSearchProps<Row>) => {
  const { t } = useTranslation();
  const [term, setTerm] = useState('');
  const canSearch = term.trim() !== '' && !isPending;

  return (
    <div className={styles.search}>
      <form
        className={styles.form}
        onSubmit={(event) => {
          // The submit button is disabled for an empty term or a search in flight, which also blocks Enter.
          event.preventDefault();
          onSearch(term.trim());
        }}
      >
        <div className={styles.input}>
          <TextInput
            id={inputId}
            labelText={placeholder}
            hideLabel
            placeholder={placeholder}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={!canSearch}>
          {t('SEARCH_KEY')}
        </Button>
        {isPending && (
          <InlineLoading description={t('INPATIENT_QUEUE_SEARCHING')} />
        )}
      </form>
      <QueueAllSearchResults
        rows={rows}
        isSuccess={isSuccess}
        isOpeningSingleRow={isOpeningSingleRow}
        showExtraId={showExtraId}
        onOpen={onOpen}
      />
    </div>
  );
};
