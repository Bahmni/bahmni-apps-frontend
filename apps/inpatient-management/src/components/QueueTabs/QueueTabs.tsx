import { QueueTabs as QueueTabsView } from '@bahmni/widgets';
import { useState } from 'react';
import { queueTabTestId } from '../../constants/queue';
import { useQueueSelection } from '../../hooks/useQueueSelection';
import type { QueueDefinition } from '../../types/queue';
import { QueueAllSearch } from '../QueueAllSearch';
import { QueueLookupPanel } from '../QueueLookupPanel';
import { QueueTabLabel } from '../QueueTabLabel';

interface QueueTabsProps {
  visible: QueueDefinition[];
}

/**
 * The queue tabs of the page, driven by the `?queue=` selection (FR-QUEUE-004). The tab list, panels and focus
 * rules are the shared `QueueTabs` widget; this page part owns the selection, the filter text and the body of the
 * selected tab: a lookup queue (tiles and filter) or the "All" search (no `searchHandler`).
 */
export const QueueTabs = ({ visible }: QueueTabsProps) => {
  const { selectedId, select } = useQueueSelection(visible);

  // Keyed by queue id: text typed on one queue reads as empty on another, so a tab change clears it (FR-QUEUE-012).
  const [filter, setFilter] = useState({ queueId: '', text: '' });
  const filterText = filter.queueId === selectedId ? filter.text : '';

  return (
    <QueueTabsView
      selectedId={selectedId}
      onSelect={select}
      tabs={visible.map((definition) => ({
        id: definition.id,
        testId: queueTabTestId(definition.id),
        label: (
          <QueueTabLabel
            definition={definition}
            filterText={definition.id === selectedId ? filterText : ''}
          />
        ),
      }))}
      renderPanel={(id) => {
        const definition = visible.find((entry) => entry.id === id);
        if (!definition) return null;
        return definition.searchHandler ? (
          <QueueLookupPanel
            definition={definition}
            filterText={filterText}
            onFilterChange={(text) => setFilter({ queueId: id, text })}
          />
        ) : (
          <QueueAllSearch definition={definition} />
        );
      }}
    />
  );
};
