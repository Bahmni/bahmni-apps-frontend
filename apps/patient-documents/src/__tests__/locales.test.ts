import locale_en from '../../public/locales/locale_en.json';
import locale_es from '../../public/locales/locale_es.json';

describe('locales', () => {
  it('define the same keys in English and Spanish', () => {
    const english = Object.keys(locale_en).sort();
    const spanish = Object.keys(locale_es).sort();
    expect(spanish).toEqual(english);
  });
});
