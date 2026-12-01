import { registerSearchWidget } from '../registry';
import CommonSearchWidget from './CommonSearchWidget';

registerSearchWidget({
  key: 'commonSearch',
  component: CommonSearchWidget,
});

export { default as CommonSearchWidget } from './CommonSearchWidget';
export { default as SearchForm } from './components/SearchForm';
export type { SearchFormProps } from './components/SearchForm';
export { default as ResultsTable } from './components/ResultsTable';
export type { ResultsTableProps } from './components/ResultsTable';
export {
  buildPayload,
  resolveRows,
  validateRows,
  buildPaginationMeta,
} from './utils';
export type {
  CriterionConfig,
  CriterionRow,
  CriterionValue,
  ResultFieldConfig,
  RowSelectMode,
  SearchContextConfig,
  SearchPayload,
  SearchResponse,
} from './models';
