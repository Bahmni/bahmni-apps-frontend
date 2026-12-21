import en from '../../public/locales/locale_en.json';
import es from '../../public/locales/locale_es.json';

// Spec 008 (FR-TAG-017): the bed tag texts that take values. Key existence and a Spanish text that differs from the
// English one are proven for every key by `localeParity.test.ts` (BM-SHELL-34); a translation that lost or renamed a
// `{{placeholder}}` would still pass that test and then render the placeholder literally.
const BED_TAG_KEYS_WITH_VALUES = [
  'INPATIENT_TAG_ADD_FAILED',
  'INPATIENT_TAG_EDIT_ARIA_LABEL',
  'INPATIENT_TAG_REMOVE_FAILED',
  'INPATIENT_TAG_REMOVE_TAG_LABEL',
];

const placeholders = (text: string): string[] =>
  (text.match(/{{\w+}}/g) ?? []).sort();

describe('locale files: bed tags', () => {
  it.each(BED_TAG_KEYS_WITH_VALUES)(
    'BM-TAG-36: %s keeps its placeholders in Spanish',
    (key) => {
      const english: Record<string, string> = en;
      const spanish: Record<string, string> = es;

      expect(placeholders(english[key]).length).toBeGreaterThan(0);
      expect(placeholders(spanish[key])).toEqual(placeholders(english[key]));
    },
  );
});
