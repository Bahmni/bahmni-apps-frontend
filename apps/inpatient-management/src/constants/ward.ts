/** Landmark ids of the Ward View region (stable for E2E selectors, R-15). */
export const WARD_VIEW_ID = 'ward-view';
export const WARD_SELECTOR_ID = 'ward-selector';
export const ROOM_SELECTOR_ID = 'room-selector';

/** One key per skeleton ward button shown while the ward list loads (also in its test id). */
export const WARD_SKELETON_KEYS = ['first', 'second', 'third'] as const;

/** Test id of a ward button: `ward-button-<uuid>-test-id`. */
export const wardButtonTestId = (uuid: string): string =>
  `ward-button-${uuid}-test-id`;

const isAsciiAlnum = (char: string): boolean =>
  (char >= 'a' && char <= 'z') || (char >= '0' && char <= '9');

/**
 * Lower-cased room name with every run of non-alphanumerics replaced by `-` (ends trimmed).
 *
 * One pass instead of two `replace` calls: `^-+|-+$` backtracked on long runs of `-` (Sonar S8786).
 */
const slugify = (name: string): string => {
  let slug = '';
  for (const char of name.toLowerCase()) {
    if (isAsciiAlnum(char)) {
      slug += char;
    } else if (slug !== '' && !slug.endsWith('-')) {
      slug += '-';
    }
  }
  return slug.endsWith('-') ? slug.slice(0, -1) : slug;
};

/** Test id of a room button: `room-button-<name-slug>-test-id`. */
export const roomButtonTestId = (name: string): string =>
  `room-button-${slugify(name)}-test-id`;
