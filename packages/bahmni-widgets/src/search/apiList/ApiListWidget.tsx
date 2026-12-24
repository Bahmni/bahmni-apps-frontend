import {
  Button,
  CodeSnippetSkeleton,
  InlineNotification,
  Search,
} from '@bahmni/design-system';
import {
  get,
  getConfig,
  getUserLoginLocation,
  hasPrivilege,
  useTranslation,
  UserLocation,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useState } from 'react';
import { useActivePractitioner } from '../../activePractitioner';
import { usePatientUUID } from '../../hooks/usePatientUUID';
import { useUserPrivilege } from '../../userPrivileges/useUserPrivilege';
import { resolveNavigationURL } from '../../utils/urlUtils';
import { SearchWidgetProps } from '../models';
import ResultsTable from '../shared/components/ResultsTable';
import searchBarStyles from '../shared/styles/SearchBar.module.scss';
import { validateConfigForActions } from '../shared/utils';
import { ApiListConfig, ApiListRow } from './models';
import schema from './schema.json';
import styles from './styles/ApiListWidget.module.scss';
import {
  DEFAULT_SEARCH_COLUMNS,
  extractRows,
  filterRowsBySearch,
  getReferencedPlaceholders,
  getToday,
  hasUnknownPlaceholder,
  resolveRequest,
} from './utils';

const DEFAULT_SEARCH_PLACEHOLDER =
  'REGISTRATION_PATIENT_SEARCH_INPUT_PLACEHOLDER';

const validateConfig = (config: ApiListConfig): string | null =>
  hasUnknownPlaceholder(config)
    ? 'API_LIST_CONFIG_VALIDATION_UNKNOWN_PLACEHOLDER'
    : validateConfigForActions([config]);

const ApiListWidget = ({
  extensionParams,
  onCountChange,
  label,
}: SearchWidgetProps) => {
  const { t } = useTranslation();
  const instanceId = useId();
  const idOf = (name: string) => `api-list-${name}-${instanceId}`;
  const { userPrivileges } = useUserPrivilege();
  const { practitioner, loading: isPractitionerLoading } =
    useActivePractitioner();
  const patientUuid = usePatientUUID();
  const configUrl = extensionParams?.configUrl;
  const [searchTerm, setSearchTerm] = useState('');
  const [location] = useState<UserLocation | null>(() => {
    try {
      return getUserLoginLocation();
    } catch {
      return null;
    }
  });

  const {
    isLoading: isConfigLoading,
    error: configError,
    data: config,
  } = useQuery({
    queryKey: ['apiListConfig', configUrl],
    queryFn: () => getConfig<ApiListConfig>(configUrl!, schema),
    enabled: !!configUrl,
  });

  const configValidationError = useMemo(
    () => (config ? validateConfig(config) : null),
    [config],
  );

  const isWaitingForPractitioner =
    !!config &&
    getReferencedPlaceholders(config).includes('providerUuid') &&
    isPractitionerLoading &&
    !practitioner;

  const request = useMemo(
    () =>
      config && !configValidationError
        ? resolveRequest(config, {
            locationUuid: location?.uuid,
            providerUuid: practitioner?.uuid,
            patientUuid,
            today: getToday(),
          })
        : null,
    [config, configValidationError, location, practitioner, patientUuid],
  );

  const {
    isLoading: isRowsLoading,
    isError: isRowsError,
    data: rows,
  } = useQuery({
    queryKey: ['apiList', configUrl, request?.url, request?.params],
    queryFn: async () =>
      extractRows(
        await get(request!.url, { params: request!.params }),
        config!.response?.rows,
      ),
    enabled: !!request,
    // A live queue must not show data from an earlier visit, so the app-wide
    // cache defaults (five minutes stale, no refetch on mount) do not apply.
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval:
      config?.refreshTime && !searchTerm.trim()
        ? config.refreshTime * 1000
        : false,
  });

  const filteredRows = useMemo(
    () =>
      filterRowsBySearch(
        rows ?? [],
        searchTerm,
        config?.searchColumns ?? DEFAULT_SEARCH_COLUMNS,
      ),
    [rows, searchTerm, config],
  );

  const count = rows ? filteredRows.length : null;
  useEffect(() => {
    onCountChange?.(count);
  }, [count, onCountChange]);

  const resultFields = useMemo(
    () =>
      config?.resultFields.map((field) => ({
        ...field,
        enableSort: field.enableSort ?? field.type !== 'image',
      })) ?? [],
    [config],
  );

  const openSingleMatch = async () => {
    if (!config || filteredRows.length !== 1) return;
    const action = config.actions?.find(
      (candidate) =>
        config.resultFields.some((field) => field.action === candidate.key) &&
        hasPrivilege(userPrivileges, candidate.requiredPrivileges ?? []),
    );
    if (!action) return;
    const href = await resolveNavigationURL(
      action.navigationURL,
      filteredRows[0],
    );
    if (href) window.location.assign(href);
  };

  if (isConfigLoading || isWaitingForPractitioner || isRowsLoading)
    return (
      <CodeSnippetSkeleton
        id={idOf('loading')}
        testId="api-list-loading-test-id"
        type="multi"
        className={styles.fullWidth}
      />
    );

  if (configError || !configUrl || !config || configValidationError)
    return (
      <InlineNotification
        id={idOf('config-error')}
        testId="api-list-config-error-test-id"
        kind="error"
        lowContrast
        title={t('API_LIST_CONFIG_ERROR')}
        subtitle={configValidationError ? t(configValidationError) : ''}
      />
    );

  if (!request)
    return (
      <InlineNotification
        id={idOf('missing-value')}
        testId="api-list-missing-value-test-id"
        kind="error"
        lowContrast
        title={t('API_LIST_REQUIRED_VALUE_MISSING')}
      />
    );

  if (isRowsError && !rows)
    return (
      <InlineNotification
        id={idOf('error')}
        testId="api-list-error-test-id"
        kind="error"
        lowContrast
        title={t('API_LIST_API_ERROR_MESSAGE')}
      />
    );

  const placeholder = t(config.searchPlaceholder ?? DEFAULT_SEARCH_PLACEHOLDER);

  return (
    <div id={idOf('widget')} data-testid="api-list-widget-test-id">
      <div
        id={idOf('search-tile')}
        data-testid="api-list-search-tile"
        className={searchBarStyles.searchBarContainer}
      >
        <div className={searchBarStyles.searchBar}>
          <Search
            id={idOf('searchbar')}
            testId="api-list-searchbar-test-id"
            placeholder={placeholder}
            labelText={placeholder}
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void openSingleMatch();
            }}
            onClear={() => setSearchTerm('')}
          />
          <Button
            id={idOf('search-button')}
            testId="api-list-search-button-test-id"
            size="md"
            disabled={searchTerm.trim().length === 0}
            onClick={() => void openSingleMatch()}
          >
            {t('REGISTRATION_PATIENT_SEARCH_BUTTON_TITLE')}
          </Button>
        </div>
      </div>
      {isRowsError && (
        <InlineNotification
          id={idOf('refresh-error')}
          testId="api-list-refresh-error-test-id"
          kind="warning"
          lowContrast
          title={t('API_LIST_REFRESH_ERROR_MESSAGE')}
        />
      )}
      <div className={styles.results}>
        <ResultsTable
          id={idOf('results-table')}
          testId="api-list-results-table"
          ariaLabel={label}
          title=""
          config={{ resultFields, actions: config.actions }}
          results={filteredRows as ApiListRow[]}
          defaultPageSize={config.pageSize}
          pageResetKey={searchTerm}
          layout="auto"
          emptyStateMessage={t('API_LIST_NO_RESULTS')}
        />
      </div>
    </div>
  );
};

export default ApiListWidget;
