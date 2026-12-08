import { get } from '../../api';
import { SESSION_URL } from '../../constants/app';
import { LOCALE_LANGUAGES_URL } from '../constants';
import { getAvailableLocales } from '../localeService';

jest.mock('../../api', () => ({
  get: jest.fn(),
}));

const ENGLISH_ONLY = [{ code: 'en', nativeName: 'English' }];

const NAMES = {
  locales: [
    { code: 'en', nativeName: 'English' },
    { code: 'es', nativeName: 'Español' },
    { code: 'fr', nativeName: 'Français' },
    { code: 'pt_BR', nativeName: 'Português (Brasil)' },
  ],
};

const mockResponses = (session: unknown, names: unknown) => {
  (get as jest.Mock).mockImplementation((url: string) => {
    const body = url === SESSION_URL ? session : names;
    return body instanceof Error ? Promise.reject(body) : Promise.resolve(body);
  });
};

describe('localeService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should read the anonymous session and the v2 names file, skipping the login redirect', async () => {
    mockResponses({ allowedLocales: ['en'] }, NAMES);

    await getAvailableLocales();

    expect(LOCALE_LANGUAGES_URL).toBe(
      '/bahmni_config/openmrs/apps/home/v2/locale_languages.json',
    );
    expect(get).toHaveBeenCalledWith(
      SESSION_URL,
      expect.objectContaining({ skipAuthRedirect: true }),
    );
    expect(get).toHaveBeenCalledWith(
      LOCALE_LANGUAGES_URL,
      expect.objectContaining({ skipAuthRedirect: true }),
    );
  });

  it('should pair each allowed code with its native name, in allowed-list order', async () => {
    mockResponses({ allowedLocales: ['fr', 'en', 'es'] }, NAMES);

    await expect(getAvailableLocales()).resolves.toEqual([
      { code: 'fr', nativeName: 'Français' },
      { code: 'en', nativeName: 'English' },
      { code: 'es', nativeName: 'Español' },
    ]);
  });

  it('should normalise pt-BR from the session to pt_BR, also when matching names', async () => {
    mockResponses({ allowedLocales: ['en', 'pt-BR'] }, NAMES);

    await expect(getAvailableLocales()).resolves.toEqual([
      { code: 'en', nativeName: 'English' },
      { code: 'pt_BR', nativeName: 'Português (Brasil)' },
    ]);
  });

  it('should match names written with a dash in the names file', async () => {
    mockResponses(
      { allowedLocales: ['en', 'pt-BR'] },
      { locales: [{ code: 'pt-BR', nativeName: 'Português' }] },
    );

    await expect(getAvailableLocales()).resolves.toEqual([
      { code: 'en', nativeName: 'en' },
      { code: 'pt_BR', nativeName: 'Português' },
    ]);
  });

  it('should show the code itself for a code the names file does not list', async () => {
    mockResponses({ allowedLocales: ['en', 'xx'] }, NAMES);

    await expect(getAvailableLocales()).resolves.toEqual([
      { code: 'en', nativeName: 'English' },
      { code: 'xx', nativeName: 'xx' },
    ]);
  });

  it('should trim, drop empty and non-string codes, and de-duplicate', async () => {
    mockResponses(
      {
        allowedLocales: [
          ' fr ',
          '',
          '  ',
          42,
          null,
          'en',
          'fr',
          'pt-BR',
          'pt_BR',
        ],
      },
      NAMES,
    );

    await expect(getAvailableLocales()).resolves.toEqual([
      { code: 'fr', nativeName: 'Français' },
      { code: 'en', nativeName: 'English' },
      { code: 'pt_BR', nativeName: 'Português (Brasil)' },
    ]);
  });

  it('should ignore malformed names entries and keep the first name of a duplicate', async () => {
    mockResponses(
      { allowedLocales: ['en', 'fr', 'es'] },
      {
        locales: [
          null,
          'fr',
          { code: 'fr' },
          { nativeName: 'Nada' },
          { code: 7, nativeName: 'Seven' },
          { code: 'es', nativeName: '   ' },
          { code: 'en', nativeName: ' English ' },
          { code: 'en', nativeName: 'Other' },
          { code: 'fr', nativeName: 'Français' },
        ],
      },
    );

    await expect(getAvailableLocales()).resolves.toEqual([
      { code: 'en', nativeName: 'English' },
      { code: 'fr', nativeName: 'Français' },
      { code: 'es', nativeName: 'es' },
    ]);
  });

  describe('fallback to English only', () => {
    it.each([
      ['an HTML page instead of the session', '<html>login</html>'],
      ['a session without allowedLocales', { authenticated: false }],
      ['allowedLocales that is not an array', { allowedLocales: 'en, fr' }],
      ['an empty allowedLocales', { allowedLocales: [] }],
      ['only unusable allowedLocales', { allowedLocales: ['', 5, null] }],
      ['a null session', null],
    ])('should resolve to English for %s', async (_, session) => {
      mockResponses(session, NAMES);

      await expect(getAvailableLocales()).resolves.toEqual(ENGLISH_ONLY);
    });

    it.each([
      ['a 404 HTML page', '<!DOCTYPE html><html>Not Found</html>'],
      ['a body that is not an object', 'en, fr'],
      ['a null body', null],
      ['a body without locales', { languages: [] }],
      ['locales that is not an array', { locales: { en: 'English' } }],
      ['an empty locales list', { locales: [] }],
      ['entries without a usable code and name', { locales: [{ code: 'en' }] }],
    ])('should resolve to English for names file with %s', async (_, names) => {
      mockResponses({ allowedLocales: ['en', 'fr'] }, names);

      await expect(getAvailableLocales()).resolves.toEqual(ENGLISH_ONLY);
    });

    it('should resolve to English when the session request fails', async () => {
      mockResponses(new Error('Network Error'), NAMES);

      await expect(getAvailableLocales()).resolves.toEqual(ENGLISH_ONLY);
    });

    it('should retry the session once, as an expired session cookie fails the first request', async () => {
      (get as jest.Mock).mockImplementation((url: string) =>
        url === SESSION_URL
          ? (get as jest.Mock).mock.calls.filter(([u]) => u === SESSION_URL)
              .length === 1
            ? Promise.reject(new Error('401'))
            : Promise.resolve({ allowedLocales: ['en', 'fr'] })
          : Promise.resolve(NAMES),
      );

      await expect(getAvailableLocales()).resolves.toEqual([
        { code: 'en', nativeName: 'English' },
        { code: 'fr', nativeName: 'Français' },
      ]);
    });

    it('should not retry the session more than once', async () => {
      mockResponses(new Error('Network Error'), NAMES);

      await getAvailableLocales();

      expect(
        (get as jest.Mock).mock.calls.filter(([url]) => url === SESSION_URL),
      ).toHaveLength(2);
    });

    it('should resolve to English when the names file request fails', async () => {
      mockResponses({ allowedLocales: ['en', 'fr'] }, new Error('404'));

      await expect(getAvailableLocales()).resolves.toEqual(ENGLISH_ONLY);
    });

    it('should resolve to English when both requests fail', async () => {
      (get as jest.Mock).mockRejectedValue(new Error('Network Error'));

      await expect(getAvailableLocales()).resolves.toEqual(ENGLISH_ONLY);
    });

    it('should return a fresh array each time', async () => {
      (get as jest.Mock).mockRejectedValue(new Error('Network Error'));

      const first = await getAvailableLocales();
      first.push({ code: 'xx', nativeName: 'xx' });

      await expect(getAvailableLocales()).resolves.toEqual(ENGLISH_ONLY);
    });
  });
});
