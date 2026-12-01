import './commonSearch';

export {
  registerSearchWidget,
  getSearchWidget,
  clearSearchWidgetRegistry,
  type SearchWidget,
} from './registry';

export type { SearchWidgetProps } from './models';

export {
  CommonSearchWidget,
  SearchForm,
  ResultsTable,
  buildPayload,
  resolveRows,
  validateRows,
  buildPaginationMeta,
} from './commonSearch';
export type {
  SearchFormProps,
  ResultsTableProps,
  CriterionConfig,
  CriterionRow,
  CriterionValue,
  ResultFieldConfig,
  RowSelectMode,
  SearchContextConfig,
  SearchPayload,
  SearchResponse,
} from './commonSearch';
