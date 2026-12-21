import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import type { ReactNode } from 'react';
import styles from './styles/QueueTabs.module.scss';

export interface QueueTabsTab {
  id: string;
  /** Test id of the tab (a Carbon `Tab` overrides its DOM id). */
  testId?: string;
  /** Content of the tab, for example a `QueueTabLabel`. */
  label: ReactNode;
}

export interface QueueTabsProps {
  tabs: QueueTabsTab[];
  /** The selected tab; the first one when it is missing or not among `tabs`. */
  selectedId?: string;
  /** Called with the id of a tab other than the selected one. */
  onSelect: (id: string) => void;
  /** The body of the selected tab; no other panel has content. */
  renderPanel: (id: string) => ReactNode;
}

/**
 * Queue tabs driven by the selection of the host (FR-QUEUE-004). Only the selected panel has content, so selecting a
 * different tab mounts a new panel and re-selecting the selected tab does nothing (FR-QUEUE-011). Selecting a tab
 * never moves focus: it stays on the tab that was used, with arrows, Enter, Space or the pointer (constitution R-46).
 *
 * Design-system checks (plan R3, R4): `Tab` accepts element children; a Tab `id` is overridden by Carbon, hence the
 * test id only.
 */
export const QueueTabs = ({
  tabs,
  selectedId,
  onSelect,
  renderPanel,
}: QueueTabsProps) => {
  const { t } = useTranslation();
  const selectedIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === selectedId),
  );

  return (
    <Tabs
      selectedIndex={selectedIndex}
      onChange={({ selectedIndex: index }) => {
        const tab = tabs[index];
        if (tab && tab.id !== selectedId) onSelect(tab.id);
      }}
    >
      <TabList aria-label={t('INPATIENT_QUEUE_TABS_ARIA')}>
        {tabs.map((tab) => (
          <Tab key={tab.id} testId={tab.testId}>
            {tab.label}
          </Tab>
        ))}
      </TabList>
      <TabPanels>
        {tabs.map((tab) => (
          <TabPanel key={tab.id} className={styles.panel}>
            {tab.id === selectedId && (
              <div className={styles.panelBody}>{renderPanel(tab.id)}</div>
            )}
          </TabPanel>
        ))}
      </TabPanels>
    </Tabs>
  );
};
