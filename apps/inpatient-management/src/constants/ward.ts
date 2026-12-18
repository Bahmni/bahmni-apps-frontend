/** Landmark ids of the Ward View region (stable for E2E selectors, R-15). */
export const WARD_VIEW_ID = 'ward-view';
export const WARD_SELECTOR_ID = 'ward-selector';
export const ROOM_SELECTOR_ID = 'room-selector';

/** One key per skeleton ward button shown while the ward list loads (also in its test id). */
export const WARD_SKELETON_KEYS = ['first', 'second', 'third'] as const;

/** Test id of a ward button: `ward-button-<uuid>-test-id`. */
export const wardButtonTestId = (uuid: string): string =>
  `ward-button-${uuid}-test-id`;

/** Lower-cased room name with every run of non-alphanumerics replaced by `-` (ends trimmed). */
const slugify = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Test id of a room button: `room-button-<name-slug>-test-id`. */
export const roomButtonTestId = (name: string): string =>
  `room-button-${slugify(name)}-test-id`;
