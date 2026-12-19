import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useState } from 'react';
import { queueTabTestId } from '../../constants/queue';
import { useQueueSelection } from '../../hooks/useQueueSelection';
import type { QueueDefinition } from '../../services/queue';
import { QueueAllSearch } from '../QueueAllSearch';
import { QueueLookupPanel } from '../QueueLookupPanel';
import { QueueTabLabel } from '../QueueTabLabel';
import styles from './styles/QueueTabs.module.scss';

interface QueueTabsProps {
  visible: QueueDefinition[];
}

interface QueuePanelProps {
  definition: QueueDefinition;
  filterText: string;
  onFilterChange: (text: string) => void;
}

/** The body of the selected tab: a lookup queue (tiles and filter) or the "All" search (no `searchHandler`). */
const QueuePanel = ({
  definition,
  filterText,
  onFilterChange,
}: QueuePanelProps) => (
  <div className={styles.panelBody}>
    {definition.searchHandler ? (
      <QueueLookupPanel
        definition={definition}
        filterText={filterText}
        onFilterChange={onFilterChange}
      />
    ) : (
      <QueueAllSearch definition={definition} />
    )}
  </div>
);

/**
 * The queue tabs of the page, driven by the `?queue=` selection (FR-QUEUE-004). Only the selected panel has content,
 * so selecting a different tab mounts a new observer of that queue (refetch on mount) and re-selecting the selected
 * tab does nothing (FR-QUEUE-011). Selecting a tab never moves focus: it stays on the tab that was used, with arrows,
 * Enter, Space or the pointer (constitution R-46, DEF-QUEUE-19).
 *
 * Design-system checks (plan R3, R4): `Tab` accepts element children; a Tab `id` is overridden by Carbon, hence the
 * test id only.
 */
export const QueueTabs = ({ visible }: QueueTabsProps) => {
  const { t } = useTranslation();
  const { selectedId, select } = useQueueSelection(visible);
  const selectedIndex = Math.max(
    0,
    visible.findIndex((definition) => definition.id === selectedId),
  );

  // Keyed by queue id: text typed on one queue reads as empty on another, so a tab change clears it (FR-QUEUE-012).
  const [filter, setFilter] = useState({ queueId: '', text: '' });
  const filterText = filter.queueId === selectedId ? filter.text : '';

  return (
    <Tabs
      selectedIndex={selectedIndex}
      onChange={({ selectedIndex: index }) => {
        const definition = visible[index];
        if (definition && definition.id !== selectedId) select(definition.id);
      }}
    >
      <TabList aria-label={t('INPATIENT_QUEUE_TABS_ARIA')}>
        {visible.map((definition) => (
          <Tab key={definition.id} testId={queueTabTestId(definition.id)}>
            <QueueTabLabel
              definition={definition}
              filterText={definition.id === selectedId ? filterText : ''}
            />
          </Tab>
        ))}
      </TabList>
      <TabPanels>
        {visible.map((definition) => (
          <TabPanel key={definition.id} className={styles.panel}>
            {definition.id === selectedId && (
              <QueuePanel
                definition={definition}
                filterText={filterText}
                onFilterChange={(text) =>
                  setFilter({ queueId: definition.id, text })
                }
              />
            )}
          </TabPanel>
        ))}
      </TabPanels>
    </Tabs>
  );
};
