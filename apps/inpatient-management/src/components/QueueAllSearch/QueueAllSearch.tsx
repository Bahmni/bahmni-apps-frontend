import { Button, InlineLoading, TextInput } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useState } from 'react';
import { QUEUE_SEARCH_INPUT_ID } from '../../constants/queue';
import { usePatientSearch } from '../../hooks/usePatientSearch';
import { usePrimaryIdentifierLabel } from '../../hooks/usePrimaryIdentifierLabel';
import { useQueueNavigation } from '../../hooks/useQueueNavigation';
import { useSingleResultAutoOpen } from '../../hooks/useSingleResultAutoOpen';
import type { QueueDefinition } from '../../services/queue';
import { QueueAllSearchResults } from './QueueAllSearchResults';
import styles from './styles/QueueAllSearch.module.scss';

interface QueueAllSearchProps {
  definition: QueueDefinition;
}

/**
 * The "All" queue: a lucene search over every patient, not a list. The term and the results live only while this
 * panel is mounted (leaving the tab clears them, FR-QUEUE-024). Exactly one result that can be opened is opened at
 * once; anything else is shown as tiles (FR-QUEUE-023).
 */
export const QueueAllSearch = ({ definition }: QueueAllSearchProps) => {
  const { t } = useTranslation();
  const [term, setTerm] = useState('');
  const { rows, search, isPending, isSuccess } = usePatientSearch();
  const { open } = useQueueNavigation();
  const primaryIdentifier = usePrimaryIdentifierLabel();
  const { forwardUrl } = definition;
  const autoOpenRow = useSingleResultAutoOpen(rows, forwardUrl);

  const canSearch = term.trim() !== '' && !isPending;
  const placeholder = t('SEARCH_NAME_PLACEHOLDER_KEY', {
    primaryIdentifier:
      primaryIdentifier ?? t('INPATIENT_QUEUE_IDENTIFIER_FALLBACK'),
  });

  return (
    <div className={styles.search}>
      <form
        className={styles.form}
        onSubmit={(event) => {
          // The submit button is disabled for an empty term or a search in flight, which also blocks Enter.
          event.preventDefault();
          search(term.trim());
        }}
      >
        <div className={styles.input}>
          <TextInput
            id={QUEUE_SEARCH_INPUT_ID}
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
        isOpeningSingleRow={!!autoOpenRow}
        onOpen={(row) => open(forwardUrl, row)}
      />
    </div>
  );
};
