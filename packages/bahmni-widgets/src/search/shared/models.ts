export type ResultFieldFilterType = 'text' | 'select' | 'dateRange' | 'numeric';

export enum SortOrder {
  Ascending = 'asc',
  Descending = 'desc',
}

export interface NavigateAction {
  key: string;
  type: 'navigate';
  requiredPrivileges?: string[];
  navigationURL: string;
}

export type ActionConfig = NavigateAction;

export interface ResultFieldConfig {
  translationKey: string;
  expression: string;
  enableSort?: boolean;
  sortOrder?: SortOrder;
  filterType?: ResultFieldFilterType;
  action?: string;
  transform?: string;
  type?: 'name' | 'image';
}

export type RowSelectMode = 'single' | 'multi';

export type CursorDirection = 'next' | 'prev';

export interface ResultsTableConfig {
  resultFields: ResultFieldConfig[];
  actions?: ActionConfig[];
  rowSelectMode?: RowSelectMode;
  pageSize?: number;
  batchSize?: number;
}
