import { BaseLayout, CodeSnippetSkeleton, Header } from '@bahmni/design-system';
import {
  filterExtensionsByPrivileges,
  groupExtensionsByPoint,
  useTranslation,
  type Extension,
  type SearchExtension,
} from '@bahmni/services';
import {
  Suspense,
  useMemo,
  type ComponentProps,
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
} from 'react';
import { UserGlobalAction } from '../../userGlobalAction';
import { useUserPrivilege } from '../../userPrivileges/useUserPrivilege';
import styles from './styles/SearchExtensionPage.module.scss';

export interface SearchExtensionHandlerProps {
  extensions: SearchExtension[];
  tabListLabel?: string;
}

export type SearchExtensionHandler =
  | ComponentType<SearchExtensionHandlerProps>
  | LazyExoticComponent<ComponentType<SearchExtensionHandlerProps>>;

export interface SearchExtensionPageProps {
  /** All extensions from the app config; the page picks the ones it can show. */
  extensions: Extension[];
  /** Component that renders the extensions of each extension point. */
  handlers: Record<string, SearchExtensionHandler>;
  breadcrumbItems: ComponentProps<typeof Header>['breadcrumbItems'];
  /** Id of the page container. Its test id is the id followed by `-test-id`. */
  id: string;
  ariaLabel?: string;
  /** Accessible name of the tab list, passed on to the handlers. */
  tabListLabel?: string;
  /** Lists the extensions of each point by their `order`; without it the config order is kept. */
  sortByOrder?: boolean;
  /** Replaces the default header, which has the breadcrumbs and the user menu. */
  header?: ReactNode;
}

const byOrder = (a: SearchExtension, b: SearchExtension) =>
  (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);

const SearchExtensionPage = ({
  extensions,
  handlers,
  breadcrumbItems,
  id,
  ariaLabel,
  tabListLabel,
  sortByOrder = false,
  header,
}: SearchExtensionPageProps) => {
  const { t } = useTranslation();
  const { userPrivileges } = useUserPrivilege();

  const visibleHandlers = useMemo(
    () =>
      Array.from(groupExtensionsByPoint(extensions).entries())
        .map(([pointId, pointExtensions]) => {
          const permitted = filterExtensionsByPrivileges(
            pointExtensions,
            userPrivileges,
          ).filter(
            (e): e is SearchExtension =>
              !!e.extensionParams && 'searchHandler' in e.extensionParams,
          );
          return {
            pointId,
            Handler: handlers[pointId],
            filtered: sortByOrder ? permitted.sort(byOrder) : permitted,
          };
        })
        .filter(({ Handler, filtered }) => !!Handler && filtered.length > 0),
    [extensions, handlers, userPrivileges, sortByOrder],
  );

  return (
    <BaseLayout
      header={
        header ?? (
          <Header
            breadcrumbItems={breadcrumbItems}
            userMenu={<UserGlobalAction />}
          />
        )
      }
      main={
        <div
          id={id}
          data-testid={`${id}-test-id`}
          aria-label={ariaLabel}
          className={styles.page}
        >
          {visibleHandlers.length > 0 ? (
            visibleHandlers.map(({ pointId, Handler, filtered }) => (
              <div
                key={pointId}
                id={pointId}
                data-testid={`${pointId}-test-id`}
              >
                <Suspense
                  fallback={
                    <CodeSnippetSkeleton
                      type="multi"
                      className={styles.loading}
                    />
                  }
                >
                  <Handler extensions={filtered} tabListLabel={tabListLabel} />
                </Suspense>
              </div>
            ))
          ) : (
            <p
              id="no-extensions-configured"
              data-testid="no-extensions-configured-test-id"
              className={styles.message}
            >
              {t('NO_EXTENSIONS_CONFIGURED')}
            </p>
          )}
        </div>
      }
    />
  );
};

export default SearchExtensionPage;
