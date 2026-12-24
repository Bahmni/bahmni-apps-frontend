import { DataTable, Link } from '@bahmni/design-system';
import type {
  DataTableColumn,
  DataTableInstance,
  DataTablePaginationLabels,
  DataTableSetDirection,
} from '@bahmni/design-system';
import { generateUUID, hasPrivilege, useTranslation } from '@bahmni/services';
import jsonata from 'jsonata';
import {
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { UserPrivilegeContext } from '../../../userPrivileges/UserPrivilegeContext';
import { resolveNavigationURL } from '../../../utils/urlUtils';
import {
  ActionConfig,
  CursorDirection,
  ResultFieldConfig,
  ResultsTableConfig,
} from '../models';
import styles from '../styles/ResultsTable.module.scss';
import { needsDisplayKey, resultTransforms } from '../utils';
import PhotoCell from './PhotoCell';

// In an auto-width table spare space is shared by content size, so a photo
// column asks for the least width it needs instead of a fixed size.
const SHRINK_TO_CONTENT_WIDTH = '1%';

// Shown in a cell that has no value.
const EMPTY_CELL = '-';

interface ResultsTablePagination {
  currentSet: number;
  searchId: string;
  hasNextSet: boolean;
  hasPreviousSet: boolean;
  onSetChange: (direction: CursorDirection) => void;
}

export interface ResultsTableProps {
  config: ResultsTableConfig;
  results: unknown[];
  cursorPagination?: ResultsTablePagination;
  totalCount?: number;
  onRowSelect?: (rows: Record<string, unknown>[]) => void;
  id?: string;
  /** Test id of the table; defaults to `id`. */
  testId?: string;
  /** Accessible name of the table; defaults to the title, then to the generic results title. */
  ariaLabel?: string;
  title?: string;
  emptyStateMessage?: string;
  /** Pages the rows in the browser when there is no cursor pagination. */
  defaultPageSize?: number;
  /** `fixed` gives every column the same width; `auto` sizes columns to their content. */
  layout?: 'fixed' | 'auto';
  /**
   * Keeps the current page when `results` are replaced, for example by a
   * refresh, and goes back to the first page only when this value changes.
   * Without it the table returns to the first page on every change.
   */
  pageResetKey?: string;
}

type ResultRow = Record<string, unknown> & { id: string };

// The table sorts on this value, so a cell showing the placeholder counts as
// empty and sorts after the filled cells in both directions. Returning
// undefined keeps the stored value for every other cell.
const sortValue = (row: ResultRow, columnKey: string) =>
  row[columnKey] === EMPTY_CELL ? '' : undefined;

const navigateSet = (
  direction: DataTableSetDirection,
  table: DataTableInstance<ResultRow>,
  fetchSet: (direction: CursorDirection) => void,
) => {
  fetchSet(direction);
  table.resetColumnFilters();
  table.resetGlobalFilter();
};

type ResolvedField = { id: string; field: ResultFieldConfig };

// A stable id lets the table keep a row's element when the list refreshes, so
// photos do not reload and a selection survives. Ids that repeat, or rows with
// no id, fall back to the row position.
const rowIdsOf = (results: unknown[]): string[] => {
  const seen = new Set<string>();
  return results.map((item, index) => {
    const { id, uuid } = item as Record<string, unknown>;
    const raw = id ?? uuid;
    const candidate = raw != null && raw !== '' ? String(raw) : `row-${index}`;
    const rowId = seen.has(candidate) ? `${candidate}-${index}` : candidate;
    seen.add(rowId);
    return rowId;
  });
};

const evaluateRows = async (
  results: unknown[],
  resolvedFields: ResolvedField[],
  t: (key: string) => string,
  actions?: ActionConfig[],
): Promise<ResultRow[]> => {
  const compiled = resolvedFields.map(({ id, field }) => ({
    key: id,
    expr: jsonata(field.expression),
    field,
    transform: field.transform ? resultTransforms[field.transform] : undefined,
  }));

  const rowIds = rowIdsOf(results);

  return Promise.all(
    results.map(async (item, index) => {
      const row: Record<string, unknown> = { id: rowIds[index] };
      for (const { key, expr, field, transform } of compiled) {
        const value = await expr.evaluate(item as Record<string, unknown>);

        if (field.action && actions) {
          const action = actions.find((a) => a.key === field.action);
          if (action?.type === 'navigate') {
            const href = await resolveNavigationURL(action.navigationURL, item);
            row[`${key}_href`] = href;
          }
        }

        if (!value) {
          row[key] = EMPTY_CELL;
          continue;
        }
        if (needsDisplayKey(field.transform)) {
          row[key] = value;
          row[`${key}_display`] = transform
            ? transform(String(value), t)
            : String(value);
        } else {
          row[key] = transform ? transform(String(value), t) : value;
        }
      }
      return row as ResultRow;
    }),
  );
};

const ResultsTable = ({
  config,
  results,
  cursorPagination,
  totalCount,
  onRowSelect,
  id = 'common-search-results-table',
  testId,
  ariaLabel,
  title,
  emptyStateMessage,
  defaultPageSize,
  layout = 'fixed',
  pageResetKey,
}: ResultsTableProps) => {
  const { resultFields, actions, pageSize, batchSize, rowSelectMode } = config;
  const { t } = useTranslation();
  const userPrivileges =
    useContext(UserPrivilegeContext)?.userPrivileges ?? null;
  const [rows, setRows] = useState<ResultRow[] | null>(null);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);

  const allowedActions = useMemo(() => {
    if (!actions) return new Set<string>();
    return new Set(
      actions
        .filter((action) =>
          hasPrivilege(userPrivileges, action.requiredPrivileges ?? []),
        )
        .map((action) => action.key),
    );
  }, [actions, userPrivileges]);

  const resolvedFields = useMemo(
    () => resultFields.map((field) => ({ id: generateUUID(), field })),
    [resultFields],
  );

  const expressionError = useMemo(() => {
    for (const field of resultFields) {
      try {
        jsonata(field.expression);
      } catch {
        return t('COMMON_SEARCH_INVALID_EXPRESSION');
      }
    }

    if (actions) {
      for (const action of actions) {
        if (action.type === 'navigate') {
          const placeholders = [
            ...action.navigationURL.matchAll(/\{([^}]+)\}/g),
          ];
          for (const [, expression] of placeholders) {
            try {
              jsonata(expression);
            } catch {
              return t('COMMON_SEARCH_INVALID_EXPRESSION');
            }
          }
        }
      }
    }

    return null;
  }, [resultFields, actions]);

  useEffect(() => {
    if (expressionError) return;
    setEvaluationError(null);
    let cancelled = false;
    evaluateRows(results, resolvedFields, t, actions)
      .then((evaluated) => {
        if (!cancelled) setRows(evaluated);
      })
      .catch(() => {
        if (!cancelled) {
          setEvaluationError(t('COMMON_SEARCH_EVALUATION_ERROR'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [results, resolvedFields, actions, expressionError, t]);

  const errorStateMessage = expressionError ?? evaluationError;

  const renderCell = useCallback(
    (row: ResultRow, columnId: string): ReactNode => {
      const cellValue = (row[`${columnId}_display`] ?? row[columnId]) as string;
      const href = row[`${columnId}_href`] as string | null | undefined;

      const field = resolvedFields.find((rf) => rf.id === columnId)?.field;

      if (field?.type === 'image') {
        return <PhotoCell key={cellValue} src={cellValue} />;
      }

      const isNavigable =
        field?.action && href && allowedActions.has(field.action);

      if (isNavigable) {
        return (
          <Link href={href} data-testid={`link-${row.id}-${columnId}`}>
            {cellValue}
          </Link>
        );
      }

      return <span>{cellValue ?? '-'}</span>;
    },
    [resolvedFields, allowedActions],
  );

  const columns: DataTableColumn<ResultRow>[] = useMemo(
    () =>
      resolvedFields.map(({ id, field }) => ({
        key: id,
        header: t(field.translationKey),
        enableSorting: field.enableSort ?? false,
        sortEmptyLast: true,
        defaultSortDirection: field.enableSort
          ? (field.sortOrder ?? undefined)
          : field.sortOrder,
        enableFiltering: !!field.filterType,
        filterType: field.filterType,
        width: field.type === 'image' ? SHRINK_TO_CONTENT_WIDTH : undefined,
      })),
    [resolvedFields],
  );

  const paginationLabels: DataTablePaginationLabels = {
    itemsPerPageText: t('COMMON_SEARCH_PAGINATION_ITEMS_PER_PAGE'),
    itemRangeText: (min, max, total) =>
      t('COMMON_SEARCH_PAGINATION_ITEM_RANGE', { min, max, total }),
    pageRangeText: (_current, total) =>
      t('COMMON_SEARCH_PAGINATION_PAGE_RANGE', { count: total }),
    backwardText: t('COMMON_SEARCH_PAGINATION_PREVIOUS_PAGE'),
    forwardText: t('COMMON_SEARCH_PAGINATION_NEXT_PAGE'),
    pageNumberText: t('COMMON_SEARCH_PAGINATION_PAGE_NUMBER'),
  };

  const startPage =
    cursorPagination && pageSize && batchSize
      ? cursorPagination.currentSet *
          Math.max(Math.ceil(batchSize / pageSize), 1) +
        1
      : undefined;

  return (
    <DataTable
      key={cursorPagination?.searchId}
      id={id}
      dataTestId={testId ?? id}
      ariaLabel={
        ariaLabel ??
        (title?.length ? title : t('COMMON_SEARCH_RESULTS_TABLE_TITLE'))
      }
      title={
        title ??
        (totalCount === undefined
          ? t('COMMON_SEARCH_RESULTS_TABLE_TITLE')
          : t('COMMON_SEARCH_RESULTS_TABLE_TITLE_WITH_COUNT', {
              total: totalCount,
            }))
      }
      columns={columns}
      rows={rows ?? []}
      loading={rows === null}
      accessor={sortValue}
      rowSelectMode={rowSelectMode}
      onRowSelectionChange={onRowSelect}
      renderCell={renderCell}
      errorStateMessage={errorStateMessage}
      emptyStateMessage={emptyStateMessage ?? t('COMMON_SEARCH_NO_RESULTS')}
      className={
        layout === 'auto'
          ? `${styles.dataTable} ${styles.autoLayout}`
          : styles.dataTable
      }
      pagination={
        cursorPagination && pageSize
          ? {
              mode: 'cursor',
              pageSize,
              startPage,
              hasNext: cursorPagination.hasNextSet,
              hasPrevious: cursorPagination.hasPreviousSet,
              onSetChange: (direction, table) =>
                navigateSet(direction, table, cursorPagination.onSetChange),
              previousLabel: t('COMMON_SEARCH_PREVIOUS_SET'),
              nextLabel: t('COMMON_SEARCH_NEXT_SET'),
            }
          : defaultPageSize
            ? {
                mode: 'default',
                pageSize: defaultPageSize,
                labels: paginationLabels,
                ...(pageResetKey === undefined
                  ? {}
                  : { keepPageOnRowsChange: true, resetKey: pageResetKey }),
              }
            : undefined
      }
    />
  );
};

export default ResultsTable;
