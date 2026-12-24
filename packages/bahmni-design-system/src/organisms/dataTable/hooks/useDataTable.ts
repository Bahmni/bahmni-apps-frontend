import {
  getCoreRowModel,
  getExpandedRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getGroupedRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnFiltersState,
  type ExpandedState,
  type GroupingState,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
  type Table,
} from '@tanstack/react-table';
import { useMemo, useState, type ReactNode } from 'react';
import type {
  DataTableColumn,
  DataTablePaginationConfig,
  DataTableRowSelectMode,
} from '../types';
import {
  buildTanStackColumns,
  defaultRenderCell,
  initialExpandedState,
  initialSortingState,
} from '../utils';

interface UseDataTableArgs<T extends { id: string }> {
  columns: DataTableColumn<T>[];
  rows: T[];
  renderCell?: (row: T, columnKey: string) => ReactNode;
  accessor?: (row: T, columnKey: string) => unknown;
  pagination?: DataTablePaginationConfig<T>;
  initialExpandedRows?: string[];
  rowSelectMode?: DataTableRowSelectMode;
  onRowSelectionChange?: (rows: T[]) => void;
}

export const DEFAULT_PAGE_SIZE = 10;

export const useDataTable = <T extends { id: string }>({
  columns,
  rows,
  renderCell = defaultRenderCell,
  accessor,
  pagination: paginationConfig,
  initialExpandedRows,
  rowSelectMode,
  onRowSelectionChange,
}: UseDataTableArgs<T>): Table<T> => {
  const initialSorting = useMemo(() => initialSortingState(columns), [columns]);
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [grouping, setGrouping] = useState<GroupingState>([]);
  const [expanded, setExpanded] = useState<ExpandedState>(() =>
    initialExpandedState(initialExpandedRows),
  );
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const configuredPageSize = paginationConfig?.pageSize;
  const isManual = paginationConfig?.mode === 'manual';

  const [pagination, setPagination] = useState<PaginationState>(() => ({
    pageIndex: 0,
    pageSize: configuredPageSize ?? DEFAULT_PAGE_SIZE,
  }));

  const [previousPageSize, setPreviousPageSize] = useState(configuredPageSize);
  if (
    configuredPageSize !== undefined &&
    configuredPageSize !== previousPageSize
  ) {
    setPreviousPageSize(configuredPageSize);
    setPagination((prev) => ({
      ...prev,
      pageSize: configuredPageSize,
      pageIndex: 0,
    }));
  }

  const keepPage =
    paginationConfig?.mode === 'default' &&
    !!paginationConfig.keepPageOnRowsChange;
  const resetKey =
    paginationConfig?.mode === 'default'
      ? paginationConfig.resetKey
      : undefined;
  const backToFirstPage = () => {
    if (keepPage) setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  };

  const [previousRows, setPreviousRows] = useState(rows);
  if (rows !== previousRows) {
    setPreviousRows(rows);
    if (paginationConfig && !isManual && !keepPage) {
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    }
  }

  const [previousResetKey, setPreviousResetKey] = useState(resetKey);
  if (resetKey !== previousResetKey) {
    setPreviousResetKey(resetKey);
    backToFirstPage();
  }

  const paginationState: PaginationState | undefined = !paginationConfig
    ? undefined
    : paginationConfig.mode === 'manual'
      ? {
          pageIndex: paginationConfig.page - 1,
          pageSize: paginationConfig.pageSize,
        }
      : pagination;

  const tableColumns = useMemo(
    () => buildTanStackColumns(columns, renderCell, accessor),
    [columns, renderCell, accessor],
  );

  const table = useReactTable({
    data: rows,
    columns: tableColumns,
    state: {
      sorting,
      columnFilters,
      globalFilter,
      grouping,
      expanded,
      rowSelection,
      ...(paginationState ? { pagination: paginationState } : {}),
    },
    onSortingChange: (updater) => {
      setSorting((old) => {
        const next = typeof updater === 'function' ? updater(old) : updater;
        return next.length === 0 ? initialSorting : next;
      });
      backToFirstPage();
    },
    onColumnFiltersChange: (updater) => {
      setColumnFilters(updater);
      backToFirstPage();
    },
    onGlobalFilterChange: (updater) => {
      setGlobalFilter(updater);
      backToFirstPage();
    },
    onGroupingChange: setGrouping,
    onExpandedChange: setExpanded,
    enableRowSelection: !!rowSelectMode,
    enableMultiRowSelection: rowSelectMode === 'multi',
    onRowSelectionChange: (callbackFn) => {
      const updatedSelection =
        typeof callbackFn === 'function'
          ? callbackFn(rowSelection)
          : callbackFn;
      setRowSelection(updatedSelection);
      const selectedRows = rows.filter((row) => updatedSelection[row.id]);
      onRowSelectionChange?.(selectedRows);
    },
    onPaginationChange: paginationConfig
      ? (updater) => {
          if (isManual) return;
          setPagination((prev) =>
            typeof updater === 'function' ? updater(prev) : updater,
          );
        }
      : undefined,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getGroupedRowModel: getGroupedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    ...(paginationConfig && !isManual
      ? { getPaginationRowModel: getPaginationRowModel() }
      : {}),
    globalFilterFn: 'includesString',
    manualPagination: isManual,
    rowCount: isManual ? paginationConfig.totalItems : undefined,
    getRowId: (row) => row.id,
    autoResetExpanded: false,
    ...(keepPage ? { autoResetPageIndex: false } : {}),
  });

  if (keepPage) {
    const lastPage = Math.max(table.getPageCount() - 1, 0);
    if (pagination.pageIndex > lastPage) {
      setPagination((prev) => ({ ...prev, pageIndex: lastPage }));
    }
  }

  return table;
};
