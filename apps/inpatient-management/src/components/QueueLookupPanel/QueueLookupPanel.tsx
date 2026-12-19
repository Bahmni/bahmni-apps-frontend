import { TextInput } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useCallback, useMemo } from 'react';
import { QUEUE_FILTER_INPUT_ID } from '../../constants/queue';
import {
  filterQueueRows,
  mapQueueRow,
  type QueueRowView,
} from '../../domain/mapQueueRow';
import { useQueueNavigation } from '../../hooks/useQueueNavigation';
import { useQueueRows } from '../../hooks/useQueueRows';
import { useInpatientConfig } from '../../providers/inpatientConfig';
import type { QueueDefinition } from '../../services/queue';
import { QueueLookupBody } from './QueueLookupBody';
import styles from './styles/QueueLookupPanel.module.scss';

interface QueueLookupPanelProps {
  definition: QueueDefinition;
  /** The filter text; the page owns it so the tab count follows it and a tab change clears it. */
  filterText: string;
  onFilterChange: (text: string) => void;
}

/**
 * The selected lookup queue: the scope note, the filter and the patients as tiles in server order. A row opens
 * through the queue's `forwardUrl` (FR-QUEUE-026); Enter in the filter opens the only matching row (FR-QUEUE-018).
 */
export const QueueLookupPanel = ({
  definition,
  filterText,
  onFilterChange,
}: QueueLookupPanelProps) => {
  const { t } = useTranslation();
  const { inpatientConfig } = useInpatientConfig();
  const { open } = useQueueNavigation();
  const { data, isPending, isError, refetch } = useQueueRows(definition);
  const { searchColumns, forwardUrl } = definition;

  const rows = useMemo(
    () => data?.map((row) => mapQueueRow(row, { searchColumns })) ?? [],
    [data, searchColumns],
  );
  const filteredRows = useMemo(
    () => filterQueueRows(rows, filterText),
    [rows, filterText],
  );
  const openRow = useCallback(
    (row: QueueRowView) => open(forwardUrl, row),
    [open, forwardUrl],
  );

  return (
    <div className={styles.panel}>
      <p className={styles.scopeNote}>{t('INPATIENT_QUEUE_SCOPE_NOTE')}</p>
      <TextInput
        id={QUEUE_FILTER_INPUT_ID}
        labelText={t('INPATIENT_QUEUE_FILTER_LABEL')}
        value={filterText}
        disabled={!data}
        onChange={(event) => onFilterChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && filteredRows.length === 1) {
            openRow(filteredRows[0]);
          }
        }}
      />
      <QueueLookupBody
        isPending={isPending}
        isError={isError}
        hasData={!!data}
        rows={rows}
        filteredRows={filteredRows}
        showExtraId={inpatientConfig?.preferExtraIdInSearchResults === true}
        onRetry={() => void refetch()}
        onOpen={openRow}
      />
    </div>
  );
};
