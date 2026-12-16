import i18n from 'i18next';
import { LOCALE_STORAGE_KEY } from '../constants';
import { initI18n } from '../i18n';
import { getTranslations } from '../translationService';

jest.mock('../translationService', () => ({
  ...jest.requireActual('../translationService'),
  getTranslations: jest.fn(),
  getUserPreferredLocale: jest.fn(() => 'es'),
}));

describe('initI18n', () => {
  beforeAll(async () => {
    (getTranslations as jest.Mock).mockResolvedValue({
      es: { home: { GREETING: 'Hola' } },
      en: { home: { GREETING: 'Hello' } },
    });
    localStorage.setItem(LOCALE_STORAGE_KEY, 'es');
    document.documentElement.lang = 'en';

    await initI18n('home');
  });

  it('should set the document language from the language restored on start-up', () => {
    expect(document.documentElement.lang).toBe('es');
  });

  it('should follow later language changes', async () => {
    await i18n.changeLanguage('fr');

    expect(document.documentElement.lang).toBe('fr');
  });

  it('should write regional codes as language tags', async () => {
    await i18n.changeLanguage('pt_BR');

    expect(document.documentElement.lang).toBe('pt-BR');
  });
});
