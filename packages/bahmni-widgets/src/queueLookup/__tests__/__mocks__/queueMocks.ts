import i18n from 'i18next';
import type { QueueTileRow } from '../../models';

/** The English texts the host app ships for the queue widgets (the widgets only look the keys up). */
export const QUEUE_TEXTS: Record<string, string> = {
  INPATIENT_QUEUE_ROW_ADMITTED_ICON_LABEL: 'Admitted',
  INPATIENT_QUEUE_COUNT_ARIA_one: '{{count}} patient',
  INPATIENT_QUEUE_COUNT_ARIA_other: '{{count}} patients',
  INPATIENT_QUEUE_COUNT_ERROR_ARIA: 'Count unavailable',
  INPATIENT_QUEUE_COUNT_LOADING_ARIA: 'Loading count',
  INPATIENT_QUEUE_TABS_ARIA: 'Patient queues',
  INPATIENT_QUEUE_SEARCHING: 'Searching',
  NO_RESULTS_FOUND: 'No results found',
  SEARCH_KEY: 'Search',
};

export const addQueueTexts = (): void => {
  i18n.addResourceBundle('en', 'translation', QUEUE_TEXTS, true, true);
};

export const queueTileRow = (
  uuid: string,
  overrides: Partial<QueueTileRow> = {},
): QueueTileRow => ({
  uuid,
  name: `Name ${uuid}`,
  identifier: `ID-${uuid}`,
  extraIdentifier: `EXTRA-${uuid}`,
  hasBeenAdmitted: false,
  ...overrides,
});
