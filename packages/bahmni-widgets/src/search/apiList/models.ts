import type { ActionConfig, ResultFieldConfig } from '../shared/models';

export type ApiListPlaceholder =
  | 'locationUuid'
  | 'providerUuid'
  | 'patientUuid'
  | 'today';

export type PlaceholderValues = Partial<
  Record<ApiListPlaceholder, string | null | undefined>
>;

export interface ApiListConfig {
  view?: 'table';
  url: string;
  params?: Record<string, string | number | boolean>;
  response?: { rows?: string };
  pageSize?: number;
  refreshTime?: number;
  resultFields: ResultFieldConfig[];
  actions?: ActionConfig[];
  searchColumns?: string[];
  searchPlaceholder?: string;
  /** Placeholders that need a value even when the url and params do not use them. */
  requires?: ApiListPlaceholder[];
  /**
   * Placeholders whose params are left out of the request when there is no
   * value. Any other placeholder without a value blocks the request.
   */
  optional?: ApiListPlaceholder[];
}

export interface ApiListRequest {
  url: string;
  params: Record<string, string>;
}

export type ApiListRow = Record<string, unknown>;
