import { useTranslation } from '@bahmni/services';
import { QueueAllSearch as QueueAllSearchView } from '@bahmni/widgets';
import { QUEUE_SEARCH_INPUT_ID } from '../../constants/queue';
import { usePatientSearch } from '../../hooks/usePatientSearch';
import { usePrimaryIdentifierLabel } from '../../hooks/usePrimaryIdentifierLabel';
import { useQueueNavigation } from '../../hooks/useQueueNavigation';
import { useSingleResultAutoOpen } from '../../hooks/useSingleResultAutoOpen';
import { useInpatientConfig } from '../../providers/inpatientConfig';
import type { QueueDefinition } from '../../types/queue';

interface QueueAllSearchProps {
  definition: QueueDefinition;
}

/**
 * The "All" queue: a lucene search over every patient, not a list. The term and the results live only while this
 * panel is mounted (leaving the tab clears them, FR-QUEUE-024). Exactly one result that can be opened is opened at
 * once; anything else is shown as tiles (FR-QUEUE-023). The search box and the tiles are the shared `QueueAllSearch`
 * widget; this part wires the search, the navigation and the configuration.
 */
export const QueueAllSearch = ({ definition }: QueueAllSearchProps) => {
  const { t } = useTranslation();
  const { inpatientConfig } = useInpatientConfig();
  const { rows, search, isPending, isSuccess } = usePatientSearch();
  const { open } = useQueueNavigation();
  const primaryIdentifier = usePrimaryIdentifierLabel();
  const { forwardUrl } = definition;
  const autoOpenRow = useSingleResultAutoOpen(rows, forwardUrl);

  const placeholder = t('SEARCH_NAME_PLACEHOLDER_KEY', {
    primaryIdentifier:
      primaryIdentifier ?? t('INPATIENT_QUEUE_IDENTIFIER_FALLBACK'),
  });

  return (
    <QueueAllSearchView
      inputId={QUEUE_SEARCH_INPUT_ID}
      placeholder={placeholder}
      rows={rows}
      isPending={isPending}
      isSuccess={isSuccess}
      isOpeningSingleRow={!!autoOpenRow}
      showExtraId={inpatientConfig?.preferExtraIdInSearchResults === true}
      onSearch={search}
      onOpen={(row) => open(forwardUrl, row)}
    />
  );
};
