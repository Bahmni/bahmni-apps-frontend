import { useTranslation } from '@bahmni/services';
import { QueueTabLabel as QueueTabLabelView } from '@bahmni/widgets';
import { useMemo } from 'react';
import { filterQueueRows, mapQueueRow } from '../../domain/mapQueueRow';
import { resolveQueueLabel } from '../../domain/queueDefinitions';
import { useQueueRows } from '../../hooks/useQueueRows';
import type { QueueDefinition, QueueTabCount } from '../../types/queue';

interface QueueTabLabelProps {
  definition: QueueDefinition;
  /** The filter text of the selected tab: the count then shows the rows that match. */
  filterText?: string;
}

/**
 * Content of one queue tab: the translated label and, for a lookup queue, its live count. A queue without a search
 * handler (the "All" search) shows the label only and requests nothing (FR-QUEUE-025).
 */
export const QueueTabLabel = ({
  definition,
  filterText = '',
}: QueueTabLabelProps) => {
  const { t } = useTranslation();
  const isLookup = !!definition.searchHandler;
  const { data, isError } = useQueueRows(isLookup ? definition : undefined);
  const searchColumns = definition.searchColumns;

  const count = useMemo(
    () =>
      data
        ? filterQueueRows(
            data.map((row) => mapQueueRow(row, { searchColumns })),
            filterText,
          ).length
        : undefined,
    [data, filterText, searchColumns],
  );

  let state: QueueTabCount = { kind: 'loading' };
  if (count !== undefined) {
    state = { kind: 'ready', count };
  } else if (isError) {
    state = { kind: 'error' };
  }

  return (
    <QueueTabLabelView
      label={resolveQueueLabel(definition, t)}
      count={isLookup ? state : undefined}
    />
  );
};
