import type { Table } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import type { ButtonProps } from '../../atoms/button';

export type DataTableInstance<T> = Table<T>;

export type DataTableRowSelectMode = 'single' | 'multi';

export type FilterType = 'text' | 'select' | 'dateRange' | 'numeric';

export interface DataTableFilterOption {
  value: string;
  label: string;
}

export interface DataTableColumn<T> {
  key: string;
  header: string;
  enableSorting?: boolean;
  /** Keeps rows with an empty cell (null, undefined or '') after all others, in both sort directions. */
  sortEmptyLast?: boolean;
  defaultSortDirection?: 'asc' | 'desc';
  enableFiltering?: boolean;
  filterType?: FilterType;
  filterOptions?: DataTableFilterOption[];
  enableGrouping?: boolean;
  width?: string;
  align?: 'left' | 'right' | 'center';
}

export interface DataTableActionButton {
  label: string;
  disabled?: boolean;
  onClick?: () => void;
  props?: Partial<ButtonProps>;
}

export type DataTablePaginationConfig<T> =
  | DefaultPaginationConfig
  | ManualPaginationConfig<T>
  | CursorPaginationConfig<T>;

/** Texts of the page controls; any that are left out use Carbon's English defaults. */
export interface DataTablePaginationLabels {
  itemsPerPageText?: string;
  itemRangeText?: (min: number, max: number, total: number) => string;
  pageRangeText?: (current: number, total: number) => string;
  backwardText?: string;
  forwardText?: string;
  pageNumberText?: string;
}

export interface DefaultPaginationConfig {
  mode: 'default';
  pageSize?: number;
  pageSizes?: number[];
  labels?: DataTablePaginationLabels;
  /**
   * Keeps the current page when the rows are replaced, for example by a
   * refresh. The page is only pulled back when it no longer exists. The table
   * still returns to the first page when it is sorted or filtered, and when
   * `resetKey` changes. Without this the table returns to the first page
   * every time the rows change.
   */
  keepPageOnRowsChange?: boolean;
  /** With `keepPageOnRowsChange`, a change of this value returns the table to the first page. */
  resetKey?: string;
}

export interface ManualPaginationConfig<T> {
  mode: 'manual';
  page: number;
  pageSize: number;
  pageSizes?: number[];
  totalItems: number;
  labels?: DataTablePaginationLabels;
  onPageChange: (
    page: number,
    pageSize: number,
    table: DataTableInstance<T>,
  ) => void;
}

export type DataTableSetDirection = 'next' | 'prev';

export interface CursorPaginationConfig<T> {
  mode: 'cursor';
  pageSize: number;
  startPage?: number;
  hasNext: boolean;
  hasPrevious: boolean;
  disabled?: boolean;
  onSetChange: (
    direction: DataTableSetDirection,
    table: DataTableInstance<T>,
  ) => void;
  previousLabel?: string;
  nextLabel?: string;
}

export interface DataTableProps<T extends { id: string }> {
  columns: DataTableColumn<T>[];
  rows: T[];
  ariaLabel: string;
  loading?: boolean;
  emptyStateMessage?: ReactNode;
  errorStateMessage?: ReactNode | null;
  renderCell?: (row: T, columnKey: string) => ReactNode;
  accessor?: (row: T, columnKey: string) => unknown;
  className?: string;
  dataTestId?: string;
  enableGlobalSearch?: boolean;
  globalSearchPlaceholder?: string;
  renderExpandedContent?: (row: T) => ReactNode;
  shouldRowBeExpandable?: (row: T) => boolean;
  initialExpandedRows?: string[];
  pagination?: DataTablePaginationConfig<T>;
  id?: string;
  title?: string;
  description?: string;
  actionButtons?: DataTableActionButton[];
  rowSelectMode?: DataTableRowSelectMode;
  onRowSelectionChange?: (rows: T[]) => void;
}
