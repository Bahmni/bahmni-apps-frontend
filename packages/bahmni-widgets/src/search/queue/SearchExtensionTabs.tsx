import {
  CodeSnippetSkeleton,
  Icon,
  ICON_SIZE,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
} from '@bahmni/design-system';
import { useTranslation, type SearchExtension } from '@bahmni/services';
import { Suspense, useMemo, useState } from 'react';
import { getSearchWidget } from '../registry';
import styles from './styles/SearchExtensionTabs.module.scss';

export interface SearchExtensionTabsProps {
  extensions: SearchExtension[];
  /** Accessible name of the tab list. */
  tabListLabel?: string;
}

const SearchExtensionTabs = ({
  extensions,
  tabListLabel,
}: SearchExtensionTabsProps) => {
  const { t } = useTranslation();
  const [counts, setCounts] = useState<Record<string, number | null>>({});

  const countHandlers = useMemo(
    () =>
      Object.fromEntries(
        extensions.map((ext) => [
          ext.id,
          (count: number | null) =>
            setCounts((previous) =>
              previous[ext.id] === count
                ? previous
                : { ...previous, [ext.id]: count },
            ),
        ]),
      ),
    [extensions],
  );

  if (extensions.length === 0) return null;

  return (
    <Tabs>
      <TabList
        id="search-extension-tab-list"
        data-testid="search-extension-tab-list-test-id"
        aria-label={tabListLabel}
      >
        {extensions.map((ext) => (
          <Tab
            key={ext.id}
            id={`search-tab-${ext.id}`}
            data-testid={`search-tab-${ext.id}-test-id`}
            renderIcon={
              ext.icon
                ? () => (
                    <Icon
                      id={`${ext.id}-icon`}
                      testId={`${ext.id}-icon-test-id`}
                      ariaLabel={`Icon ${ext.id}`}
                      name={ext.icon!}
                      size={ICON_SIZE.SM}
                    />
                  )
                : undefined
            }
          >
            {counts[ext.id] == null
              ? t(ext.translationKey!)
              : `${t(ext.translationKey!)} (${counts[ext.id]})`}
          </Tab>
        ))}
      </TabList>
      <TabPanels>
        {extensions.map((ext) => {
          const widget = getSearchWidget(
            ext.extensionParams?.searchHandler ?? '',
          );
          const Widget = widget?.component;
          return (
            <TabPanel
              key={ext.id}
              id={`${ext.id}-panel`}
              className={styles.panel}
              data-testid={`${ext.id}-panel-test-id`}
            >
              {Widget && ext.extensionParams ? (
                <Suspense
                  fallback={
                    <CodeSnippetSkeleton
                      type="multi"
                      className={styles.loading}
                    />
                  }
                >
                  <Widget
                    extensionParams={ext.extensionParams}
                    onCountChange={countHandlers[ext.id]}
                    label={t(ext.translationKey!)}
                  />
                </Suspense>
              ) : (
                <p
                  id={`${ext.id}-widget-not-registered`}
                  data-testid="extension-widget-not-registered-test-id"
                  className={styles.message}
                >
                  {t('EXTENSION_WIDGET_NOT_REGISTERED')}
                </p>
              )}
            </TabPanel>
          );
        })}
      </TabPanels>
    </Tabs>
  );
};

export default SearchExtensionTabs;
