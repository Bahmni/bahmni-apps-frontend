import {
  TableExpandHeader,
  TableHead,
  TableHeader,
  TableRow,
  TableSelectAll,
} from '@carbon/react';
import { flexRender, type Table } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import styles from '../styles/DataTable.module.scss';
import type { DataTableColumn, DataTableRowSelectMode } from '../types';

interface DataTableHeaderRowProps<T extends { id: string }> {
  table: Table<T>;
  columns: DataTableColumn<T>[];
  expandable?: boolean;
  rowSelectMode?: DataTableRowSelectMode;
  children?: ReactNode;
}

const tanstackToCarbonSortDirection = (
  direction: false | 'asc' | 'desc',
): 'ASC' | 'DESC' | 'NONE' => {
  if (direction === 'asc') return 'ASC';
  if (direction === 'desc') return 'DESC';
  return 'NONE';
};

export const DataTableHeaderRow = <T extends { id: string }>({
  table,
  columns,
  expandable = false,
  rowSelectMode,
  children,
}: DataTableHeaderRowProps<T>) => {
  const widthByKey = new Map(
    columns.filter((col) => col.width).map((col) => [col.key, col.width]),
  );

  return (
    <TableHead>
      {table.getHeaderGroups().map((headerGroup) => (
        <TableRow key={headerGroup.id}>
          {expandable && (
            <TableExpandHeader>
              <span className={styles.visuallyHidden}>Expansion Header</span>
            </TableExpandHeader>
          )}
          {rowSelectMode === 'single' && <th scope="col" />}
          {rowSelectMode === 'multi' && (
            <TableSelectAll
              id="data-table-select-all"
              name="data-table-select-all"
              aria-label="Select all rows"
              checked={table.getIsAllRowsSelected()}
              indeterminate={table.getIsSomeRowsSelected()}
              onSelect={table.getToggleAllRowsSelectedHandler()}
            />
          )}
          {headerGroup.headers.map((header) => {
            const canSort = header.column.getCanSort();
            const sortDirection = header.column.getIsSorted();
            const width = widthByKey.get(header.column.id);
            return (
              <TableHeader
                key={header.id}
                data-testid={`table-header-${header.column.id}`}
                isSortable={canSort}
                isSortHeader={!!sortDirection}
                sortDirection={tanstackToCarbonSortDirection(sortDirection)}
                onClick={
                  canSort ? header.column.getToggleSortingHandler() : undefined
                }
                style={width ? { width } : undefined}
              >
                {flexRender(
                  header.column.columnDef.header,
                  header.getContext(),
                )}
              </TableHeader>
            );
          })}
        </TableRow>
      ))}
      {children}
    </TableHead>
  );
};
