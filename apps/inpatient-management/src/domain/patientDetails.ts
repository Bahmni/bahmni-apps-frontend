export type GenderKey =
  | 'GENDER_MALE_KEY'
  | 'GENDER_FEMALE_KEY'
  | 'GENDER_OTHER_KEY';

const GENDER_KEYS: Record<string, GenderKey> = {
  M: 'GENDER_MALE_KEY',
  F: 'GENDER_FEMALE_KEY',
  O: 'GENDER_OTHER_KEY',
};

/** Translation key of a legacy gender code; only `M`, `F` and `O` are shown, anything else gives `null` (E24). */
export const mapGenderCode = (
  code: string | null | undefined,
): GenderKey | null =>
  code && Object.prototype.hasOwnProperty.call(GENDER_KEYS, code)
    ? GENDER_KEYS[code]
    : null;
