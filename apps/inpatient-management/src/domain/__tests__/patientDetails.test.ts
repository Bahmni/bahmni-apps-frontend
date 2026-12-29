import en from '../../../public/locales/locale_en.json';
import es from '../../../public/locales/locale_es.json';
import { mapGenderCode } from '../patientDetails';

describe('mapGenderCode', () => {
  it.each([
    ['M', 'GENDER_MALE_KEY'],
    ['F', 'GENDER_FEMALE_KEY'],
    ['O', 'GENDER_OTHER_KEY'],
  ])('BM-BED-22: %s gives %s', (code, key) => {
    expect(mapGenderCode(code)).toBe(key);
  });

  it.each(['U', '', 'male', null, undefined])(
    'BM-BED-22: %p shows no gender',
    (code) => {
      expect(mapGenderCode(code)).toBeNull();
    },
  );
});

describe('gender keys', () => {
  it.each(['GENDER_MALE_KEY', 'GENDER_FEMALE_KEY', 'GENDER_OTHER_KEY'])(
    'BM-BED-22: %s exists in en and es',
    (key) => {
      expect(Object.keys(en)).toContain(key);
      expect((es as Record<string, string>)[key]).toBeTruthy();
    },
  );
});
