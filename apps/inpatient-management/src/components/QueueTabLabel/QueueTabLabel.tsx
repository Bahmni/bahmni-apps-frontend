import { useTranslation } from '@bahmni/services';
import { useMemo } from 'react';
import { filterQueueRows, mapQueueRow } from '../../domain/mapQueueRow';
import { resolveQueueLabel } from '../../domain/queueDefinitions';
import { useQueueRows } from '../../hooks/useQueueRows';
import type { QueueDefinition } from '../../services/queue';
import styles from './styles/QueueTabLabel.module.scss';

interface QueueTabLabelProps {
  definition: QueueDefinition;
  /** The filter text of the selected tab: the count then shows the rows that match. */
  filterText?: string;
}

type CountState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; count: number };

/** Count shown after the label: `(...)` while loading, `(!)` when it failed, `(n)` otherwise (FR-QUEUE-017). */
const QueueCount = ({ state }: { state: CountState }) => {
  const { t } = useTranslation();
  let text = '(...)';
  let description = t('INPATIENT_QUEUE_COUNT_LOADING_ARIA');
  if (state.kind === 'error') {
    text = '(!)';
    description = t('INPATIENT_QUEUE_COUNT_ERROR_ARIA');
  } else if (state.kind === 'ready') {
    text = `(${state.count})`;
    description = t('INPATIENT_QUEUE_COUNT_ARIA', { count: state.count });
  }

  return (
    <>
      <span
        className={`${styles.count} ${
          state.kind === 'error' ? styles.countError : ''
        }`}
        aria-hidden="true"
      >
        {text}
      </span>
      <span className="cds--visually-hidden">{description}</span>
    </>
  );
};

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

  let state: CountState = { kind: 'loading' };
  if (count !== undefined) {
    state = { kind: 'ready', count };
  } else if (isError) {
    state = { kind: 'error' };
  }

  return (
    <>
      <span>{resolveQueueLabel(definition, t)}</span>
      {isLookup && <QueueCount state={state} />}
    </>
  );
};
