import { get } from '../../api';
import { SESSION_URL } from '../../constants/app';
import { LOCALE_LANGUAGES_URL } from '../constants';
import { findOfferedLocale, getAvailableLocales } from '../localeService';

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

// The api client rethrows with the axios error as `cause` when a request opts
// out of the 401 redirect, which is how a failed /session reaches the service.
const clientError = (status: number) =>
  new Error('client message', {
    cause: { isAxiosError: true, response: { status } },
  });

const clientErrorWithCode = (code: string) =>
  new Error('client message', { cause: { isAxiosError: true, code } });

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

  it('should find the native name when the casing differs from the names file', async () => {
    mockResponses({ allowedLocales: ['PT_BR', 'FR'] }, NAMES);

    await expect(getAvailableLocales()).resolves.toEqual([
      { code: 'PT_BR', nativeName: 'Português (Brasil)' },
      { code: 'FR', nativeName: 'Français' },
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

  it.each([
    ['x/../../foo'],
    ['en?x=1'],
    ['en.json#'],
    ['e'],
    ['english-language'],
    ['en_'],
  ])(
    'should drop the code %j, which is not shaped like a locale',
    async (code) => {
      mockResponses({ allowedLocales: ['en', code, 'fr'] }, NAMES);

      await expect(getAvailableLocales()).resolves.toEqual([
        { code: 'en', nativeName: 'English' },
        { code: 'fr', nativeName: 'Français' },
      ]);
    },
  );

  it('should keep regional codes of the usual shapes', async () => {
    mockResponses(
      { allowedLocales: ['zh', 'pt-BR', 'zh-Hans-CN'] },
      { locales: [{ code: 'zh', nativeName: '中文' }] },
    );

    await expect(getAvailableLocales()).resolves.toEqual([
      { code: 'zh', nativeName: '中文' },
      { code: 'pt_BR', nativeName: 'pt_BR' },
      { code: 'zh_Hans_CN', nativeName: 'zh_Hans_CN' },
    ]);
  });

  it('should ignore a names entry whose code is not shaped like a locale', async () => {
    mockResponses(
      { allowedLocales: ['en', 'fr'] },
      {
        locales: [
          { code: 'x/../../foo', nativeName: 'Bad' },
          { code: 'en', nativeName: 'English' },
          { code: 'fr', nativeName: 'Français' },
        ],
      },
    );

    await expect(getAvailableLocales()).resolves.toEqual([
      { code: 'en', nativeName: 'English' },
      { code: 'fr', nativeName: 'Français' },
    ]);
  });

  describe('fallback to English only', () => {
    it.each([
      ['an HTML page instead of the session', '<html>login</html>'],
      [
        'only allowedLocales that are not locale codes',
        { allowedLocales: ['x/../../foo', 'en?x=1'] },
      ],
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
            ? Promise.reject(clientError(401))
            : Promise.resolve({ allowedLocales: ['en', 'fr'] })
          : Promise.resolve(NAMES),
      );

      await expect(getAvailableLocales()).resolves.toEqual([
        { code: 'en', nativeName: 'English' },
        { code: 'fr', nativeName: 'Français' },
      ]);
    });

    it('should not retry the session more than once', async () => {
      mockResponses(clientError(401), NAMES);

      await expect(getAvailableLocales()).resolves.toEqual(ENGLISH_ONLY);

      expect(
        (get as jest.Mock).mock.calls.filter(([url]) => url === SESSION_URL),
      ).toHaveLength(2);
    });

    it.each([
      ['a network error', new Error('Network Error')],
      ['a timeout', clientErrorWithCode('ECONNABORTED')],
      ['a server error', clientError(500)],
    ])('should not retry the session after %s', async (_, error) => {
      mockResponses(error, NAMES);

      await expect(getAvailableLocales()).resolves.toEqual(ENGLISH_ONLY);

      expect(
        (get as jest.Mock).mock.calls.filter(([url]) => url === SESSION_URL),
      ).toHaveLength(1);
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

describe('findOfferedLocale', () => {
  const OFFERED = [
    { code: 'en', nativeName: 'English' },
    { code: 'fr', nativeName: 'Français' },
    { code: 'pt_BR', nativeName: 'Português (Brasil)' },
  ];

  it('should find the locale with the same code', () => {
    expect(findOfferedLocale(OFFERED, 'fr')).toEqual(OFFERED[1]);
  });

  it('should match a language tag written with a dash to an underscore code', () => {
    expect(findOfferedLocale(OFFERED, 'pt-BR')).toEqual(OFFERED[2]);
  });

  it('should match a regional variant to the offered base language', () => {
    expect(findOfferedLocale(OFFERED, 'en-US')).toEqual(OFFERED[0]);
  });

  it('should not match a base language to an offered regional variant', () => {
    expect(findOfferedLocale(OFFERED, 'pt')).toBeNull();
  });

  it('should match a language with a script and region to the offered script locale', () => {
    const offered = [
      { code: 'zh', nativeName: '中文' },
      { code: 'zh_Hans', nativeName: '简体中文' },
    ];

    expect(findOfferedLocale(offered, 'zh_Hans_CN')).toEqual(offered[1]);
    expect(findOfferedLocale(offered, 'zh-Hant-TW')).toEqual(offered[0]);
  });

  it('should ignore casing and return the offered code as written', () => {
    expect(findOfferedLocale(OFFERED, 'PT_br')).toEqual(OFFERED[2]);
    expect(findOfferedLocale(OFFERED, 'EN')).toEqual(OFFERED[0]);
  });

  it('should return null when the language is not offered', () => {
    expect(findOfferedLocale(OFFERED, 'de')).toBeNull();
  });

  it('should return null without a language or without locales', () => {
    expect(findOfferedLocale(OFFERED, undefined)).toBeNull();
    expect(findOfferedLocale([], 'en')).toBeNull();
  });
});
