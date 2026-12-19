import { DEFAULT_SEARCH_COLUMNS } from '../constants/queue';

/** A queue row as the page renders it (derived, never stored; data-model.md). */
export interface QueueRowView {
  uuid: string;
  name: string;
  identifier: string;
  extraIdentifier: string;
  activeVisitUuid: string | null;
  hasBeenAdmitted: boolean;
  /** The searchColumns joined with " - ": the text the filter matches. */
  display: string;
}

export interface MapQueueRowOptions {
  searchColumns?: string[];
}

// A column that is "", null, missing or not text/number never prints as "null" or "undefined" (B-03).
const asText = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';

const firstExtraIdentifier = (raw: unknown): string => {
  if (typeof raw !== 'string' || raw === '') return '';
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null
      ? asText(Object.values(parsed)[0])
      : '';
  } catch {
    return '';
  }
};

const buildName = (row: Record<string, unknown>): string => {
  const name = asText(row.name);
  if (name) return name;
  return [asText(row.givenName), asText(row.familyName)]
    .filter(Boolean)
    .join(' ');
};

/**
 * Maps one raw row (SQL queue or lucene search) to the tolerant view model (FR-QUEUE-013): never throws, whatever
 * columns the site's handler returns.
 */
export const mapQueueRow = (
  row: Record<string, unknown>,
  { searchColumns = DEFAULT_SEARCH_COLUMNS }: MapQueueRowOptions = {},
): QueueRowView => {
  const name = buildName(row);
  const identifier = asText(row.identifier);
  const extraIdentifier =
    asText(row.extraIdentifier) ||
    firstExtraIdentifier(row.extraIdentifiers) ||
    asText(row.extraIdentifierVal) ||
    identifier;
  const columns: Record<string, unknown> = {
    ...row,
    name,
    identifier,
    extraIdentifier,
  };

  return {
    uuid: asText(row.uuid),
    name,
    identifier,
    extraIdentifier,
    activeVisitUuid: asText(row.activeVisitUuid) || null,
    hasBeenAdmitted:
      row.hasBeenAdmitted === true || row.hasBeenAdmitted === 'true',
    display: searchColumns.map((column) => asText(columns[column])).join(' - '),
  };
};

/** The tile title: the name, or the identifier when the name is empty (FR-QUEUE-035). */
export const getQueueRowTitle = (row: QueueRowView): string =>
  row.name || row.identifier;

/** Rows whose display contains the text, case-insensitively, in the given order; empty text keeps every row. */
export const filterQueueRows = (
  rows: QueueRowView[],
  text: string,
): QueueRowView[] => {
  if (!text) return rows;
  const needle = text.toLowerCase();
  return rows.filter((row) => row.display.toLowerCase().includes(needle));
};
