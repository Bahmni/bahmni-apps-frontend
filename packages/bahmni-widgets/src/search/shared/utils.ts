import {
  DEFAULT_TIME_FORMAT,
  camelToScreamingSnakeCase,
  formatCountry,
  formatDateTime,
  formatGender,
  getFormattedAge,
} from '@bahmni/services';
import type { ResultsTableConfig } from './models';

export type ResultTransform = (
  value: string,
  t: (key: string) => string,
) => string | null;

export type DateTimeValue = string | Date | number;

export const formatSearchResult = (
  value: string,
  t: (key: string) => string,
): string | null => {
  const raw = value.trim();
  if (!raw) return null;
  return t(`COMMON_SEARCH_RESULT_${camelToScreamingSnakeCase(raw)}`);
};

const TRANSFORM_KEYS = {
  formatDate: 'formatDate',
  formatTime: 'formatTime',
  formatDateTime: 'formatDateTime',
  formatAge: 'formatAge',
  formatGender: 'formatGender',
  formatCountry: 'formatCountry',
  formatSearchResult: 'formatSearchResult',
} as const;

export const resultTransforms: Record<string, ResultTransform> = {
  [TRANSFORM_KEYS.formatDate]: (value: unknown, t: (key: string) => string) =>
    formatDateTime(value as DateTimeValue, t).formattedResult,
  [TRANSFORM_KEYS.formatTime]: (value: unknown, t: (key: string) => string) =>
    formatDateTime(value as DateTimeValue, t, false, DEFAULT_TIME_FORMAT)
      .formattedResult,
  [TRANSFORM_KEYS.formatDateTime]: (
    value: unknown,
    t: (key: string) => string,
  ) => formatDateTime(value as DateTimeValue, t, true).formattedResult,
  [TRANSFORM_KEYS.formatAge]: (value: unknown, t: (key: string) => string) =>
    getFormattedAge(value as string | number, t),
  [TRANSFORM_KEYS.formatGender]: formatGender,
  [TRANSFORM_KEYS.formatCountry]: formatCountry,
  [TRANSFORM_KEYS.formatSearchResult]: formatSearchResult,
};

const DISPLAY_KEY_TRANSFORMS: string[] = [
  TRANSFORM_KEYS.formatDate,
  TRANSFORM_KEYS.formatTime,
  TRANSFORM_KEYS.formatDateTime,
  TRANSFORM_KEYS.formatAge,
];

export const needsDisplayKey = (transform?: string): boolean =>
  !!transform && DISPLAY_KEY_TRANSFORMS.includes(transform);

export const validateConfigForActions = (
  contexts: Pick<ResultsTableConfig, 'resultFields' | 'actions'>[],
): string | null => {
  for (const context of contexts) {
    const hasActionReferences = context.resultFields.some((f) => f.action);

    if (
      hasActionReferences &&
      (!context.actions || context.actions.length === 0)
    ) {
      return 'COMMON_SEARCH_CONFIG_VALIDATION_UNKNOWN_ACTION';
    }

    if (context.actions) {
      const actionKeys = context.actions.map((a) => a.key);
      const duplicates = actionKeys.filter(
        (key, idx) => actionKeys.indexOf(key) !== idx,
      );
      if (duplicates.length > 0) {
        return 'COMMON_SEARCH_CONFIG_VALIDATION_DUPLICATE_ACTION';
      }

      const actionKeySet = new Set(actionKeys);

      for (const field of context.resultFields) {
        if (field.action && !actionKeySet.has(field.action)) {
          return 'COMMON_SEARCH_CONFIG_VALIDATION_UNKNOWN_ACTION';
        }
      }
    }
  }
  return null;
};
