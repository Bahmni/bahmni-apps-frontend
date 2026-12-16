import type { ActionConfig, ResultFieldConfig } from '../commonSearch/models';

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
  requires?: ApiListPlaceholder[];
}

export interface ApiListRequest {
  url: string;
  params: Record<string, string>;
}

export type ApiListRow = Record<string, unknown>;
