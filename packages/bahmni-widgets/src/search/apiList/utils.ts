import { getTodayDate, ISO_DATE_FORMAT } from '@bahmni/services';
import { format } from 'date-fns';
import jsonata from 'jsonata';
import {
  ApiListConfig,
  ApiListPlaceholder,
  ApiListRequest,
  ApiListRow,
  PlaceholderValues,
} from './models';

export const API_LIST_PLACEHOLDERS: readonly string[] = [
  'locationUuid',
  'providerUuid',
  'patientUuid',
  'today',
];

export const DEFAULT_SEARCH_COLUMNS = ['identifier', 'name'];

const PLACEHOLDER_PATTERN = /\{([A-Za-z][A-Za-z0-9]*)\}/g;

const placeholdersIn = (text: string): string[] =>
  [...text.matchAll(PLACEHOLDER_PATTERN)].map((match) => match[1]);

const paramEntries = (params: ApiListConfig['params']): [string, string][] =>
  Object.entries(params ?? {}).map(([key, value]) => [key, String(value)]);

export const getReferencedPlaceholders = (config: ApiListConfig): string[] => [
  ...placeholdersIn(config.url),
  ...paramEntries(config.params).flatMap(([, value]) => placeholdersIn(value)),
  ...(config.requires ?? []),
  ...(config.optional ?? []),
];

export const hasUnknownPlaceholder = (config: ApiListConfig): boolean =>
  getReferencedPlaceholders(config).some(
    (name) => !API_LIST_PLACEHOLDERS.includes(name),
  );

export const getToday = (date: Date = getTodayDate()): string =>
  format(date, ISO_DATE_FORMAT);

export const resolveRequest = (
  config: ApiListConfig,
  values: PlaceholderValues,
): ApiListRequest | null => {
  const valueOf = (name: string): string | undefined => {
    const value = values[name as ApiListPlaceholder];
    if (!value) return undefined;
    return value;
  };

  if ((config.requires ?? []).some((name) => !valueOf(name))) return null;

  let urlBlocked = false;
  const url = config.url.replace(PLACEHOLDER_PATTERN, (_, name: string) => {
    const value = valueOf(name);
    if (!value) urlBlocked = true;
    return encodeURIComponent(value ?? '');
  });
  if (urlBlocked) return null;

  const optional = new Set(config.optional ?? []);
  const params: Record<string, string> = {};
  for (const [key, template] of paramEntries(config.params)) {
    const unresolved = placeholdersIn(template).filter(
      (name) => !valueOf(name),
    );
    if (unresolved.length > 0) {
      if (
        unresolved.every((name) => optional.has(name as ApiListPlaceholder))
      ) {
        continue;
      }
      return null;
    }
    params[key] = template.replace(
      PLACEHOLDER_PATTERN,
      (_, name: string) => valueOf(name) as string,
    );
  }

  return { url, params };
};

export const extractRows = async (
  data: unknown,
  rowsExpression?: string,
): Promise<ApiListRow[]> => {
  if (!rowsExpression) {
    if (!Array.isArray(data)) {
      throw new Error('API list response is not an array');
    }
    return data as ApiListRow[];
  }
  const result = await jsonata(rowsExpression).evaluate(data);
  if (result === undefined || result === null) return [];
  return (
    Array.isArray(result) ? Array.from(result) : [result]
  ) as ApiListRow[];
};

const valueAtPath = (row: ApiListRow, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>(
      (current, key) => (current as ApiListRow | undefined)?.[key],
      row,
    );

export const filterRowsBySearch = (
  rows: ApiListRow[],
  searchTerm: string,
  columns: string[],
): ApiListRow[] => {
  const needle = searchTerm.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) =>
    columns.some((column) =>
      String(valueAtPath(row, column) ?? '')
        .toLowerCase()
        .includes(needle),
    ),
  );
};
