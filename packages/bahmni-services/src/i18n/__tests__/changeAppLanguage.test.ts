import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { LOCALE_STORAGE_KEY } from '../constants';
import { changeAppLanguage } from '../i18n';
import { getTranslations } from '../translationService';

jest.mock('../translationService', () => ({
  ...jest.requireActual('../translationService'),
  getTranslations: jest.fn(),
}));

const mockGetTranslations = getTranslations as jest.MockedFunction<
  typeof getTranslations
>;

i18n.use(LanguageDetector);

describe('changeAppLanguage', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    localStorage.clear();
    if (i18n.isInitialized) {
      i18n.store.data = {};
    }
    await i18n.init({
      lng: 'en',
      fallbackLng: 'en',
      ns: ['home', 'common'],
      defaultNS: 'home',
      detection: {
        order: ['localStorage'],
        lookupLocalStorage: LOCALE_STORAGE_KEY,
      },
      resources: {
        en: {
          home: { GREETING: 'Hello' },
          common: { OK: 'OK' },
        },
      },
    });
    mockGetTranslations.mockImplementation(async (lang, ns) => ({
      [lang]: { [ns]: { GREETING: `${lang}:${ns}` } },
      ...(lang === 'en' ? {} : { en: { [ns]: { GREETING: 'Hello' } } }),
    }));
  });

  it('should load the new language for every namespace in the store', async () => {
    await changeAppLanguage('fr');

    expect(mockGetTranslations).toHaveBeenCalledTimes(2);
    expect(mockGetTranslations).toHaveBeenCalledWith('fr', 'home');
    expect(mockGetTranslations).toHaveBeenCalledWith('fr', 'common');
    expect(i18n.getResourceBundle('fr', 'home')).toEqual({
      GREETING: 'fr:home',
    });
    expect(i18n.getResourceBundle('fr', 'common')).toEqual({
      GREETING: 'fr:common',
    });
  });

  it('should switch the language after the bundles are in place', async () => {
    await changeAppLanguage('fr');

    expect(i18n.language).toBe('fr');
    expect(i18n.t('GREETING')).toBe('fr:home');
  });

  it('should store the choice under the key the other apps read', async () => {
    await changeAppLanguage('pt_BR');

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('pt_BR');
  });

  it('should still switch when a bundle comes back empty', async () => {
    mockGetTranslations.mockImplementation(async (lang, ns) => ({
      [lang]: { [ns]: {} },
      en: { [ns]: {} },
    }));

    await expect(changeAppLanguage('fr')).resolves.toBeUndefined();

    expect(i18n.language).toBe('fr');
    expect(i18n.t('GREETING')).toBe('Hello');
  });

  it('should switch without fetching when the store has no namespaces', async () => {
    i18n.store.data = {};

    await changeAppLanguage('es');

    expect(mockGetTranslations).not.toHaveBeenCalled();
    expect(i18n.language).toBe('es');
  });
});
