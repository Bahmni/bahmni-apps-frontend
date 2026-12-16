import { get } from '../../api';
import { getLoginBranding } from '../brandingService';
import { WHITE_LABEL_URL } from '../constants';

jest.mock('../../api', () => ({
  get: jest.fn(),
}));

const DEFAULTS = {
  logo: undefined,
  backgroundImage: undefined,
  helpLinkUrl: undefined,
  adminLinkUrl: undefined,
};

describe('brandingService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should read the v2 whiteLabel.json, skipping the login redirect', async () => {
    (get as jest.Mock).mockResolvedValue({});

    await getLoginBranding();

    expect(WHITE_LABEL_URL).toBe(
      '/bahmni_config/openmrs/apps/home/v2/whiteLabel.json',
    );
    expect(get).toHaveBeenCalledWith(WHITE_LABEL_URL, {
      skipAuthRedirect: true,
    });
  });

  it('should normalize a full config', async () => {
    (get as jest.Mock).mockResolvedValue({
      loginPage: {
        logo: '/bahmni_config/openmrs/apps/home/v2/logo.png',
        backgroundImage: '/bahmni_config/openmrs/apps/home/v2/background.jpg',
      },
      helpLink: { url: 'https://help.example.org' },
      adminLink: { url: 'mailto:admin@example.org' },
    });

    await expect(getLoginBranding()).resolves.toEqual({
      logo: '/bahmni_config/openmrs/apps/home/v2/logo.png',
      backgroundImage: '/bahmni_config/openmrs/apps/home/v2/background.jpg',
      helpLinkUrl: 'https://help.example.org',
      adminLinkUrl: 'mailto:admin@example.org',
    });
  });

  it('should default whatever a partial config leaves out', async () => {
    (get as jest.Mock).mockResolvedValue({
      loginPage: { logo: '/logo.png' },
    });

    await expect(getLoginBranding()).resolves.toEqual({
      ...DEFAULTS,
      logo: '/logo.png',
    });
  });

  it('should ignore values of the wrong type', async () => {
    (get as jest.Mock).mockResolvedValue({
      loginPage: {
        logo: 42,
      },
      helpLink: { url: '  ' },
      adminLink: { url: 42 },
    });

    await expect(getLoginBranding()).resolves.toEqual(DEFAULTS);
  });

  it('should treat non-object sections as absent', async () => {
    (get as jest.Mock).mockResolvedValue({
      loginPage: 'logo.png',
      helpLink: 'https://help.example.org',
      adminLink: 'https://admin.example.org',
    });

    await expect(getLoginBranding()).resolves.toEqual(DEFAULTS);
  });

  describe('background image', () => {
    it('should be absent when the config does not set one', async () => {
      (get as jest.Mock).mockResolvedValue({ loginPage: { logo: '/l.png' } });

      const result = await getLoginBranding();

      expect(result.backgroundImage).toBeUndefined();
    });

    it.each([[''], ['   '], [42], [null]])(
      'should treat %j as absent',
      async (value) => {
        (get as jest.Mock).mockResolvedValue({
          loginPage: { backgroundImage: value },
        });

        const result = await getLoginBranding();

        expect(result.backgroundImage).toBeUndefined();
      },
    );

    it.each([
      'javascript:alert(1)',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'file:///etc/passwd',
    ])('should drop the unsafe URL %j', async (url) => {
      (get as jest.Mock).mockResolvedValue({
        loginPage: { backgroundImage: url },
      });

      const result = await getLoginBranding();

      expect(result.backgroundImage).toBeUndefined();
    });

    it('should keep an http(s) URL', async () => {
      (get as jest.Mock).mockResolvedValue({
        loginPage: { backgroundImage: 'https://cdn.example.org/bg.jpg' },
      });

      const result = await getLoginBranding();

      expect(result.backgroundImage).toBe('https://cdn.example.org/bg.jpg');
    });
  });

  describe('URL safety', () => {
    const configWith = (logo: unknown, helpUrl: unknown) => ({
      loginPage: { logo },
      helpLink: { url: helpUrl },
      adminLink: { url: helpUrl },
    });

    it.each([
      '/bahmni_config/openmrs/apps/home/v2/logo.png',
      'logo.png',
      'https://cdn.example.org/logo.png',
      'http://cdn.example.org/logo.png',
      '//cdn.example.org/logo.png',
    ])('should keep the web or relative URL %s', async (url) => {
      (get as jest.Mock).mockResolvedValue(configWith(url, url));

      const result = await getLoginBranding();

      expect(result.logo).toBe(url);
      expect(result.helpLinkUrl).toBe(url);
      expect(result.adminLinkUrl).toBe(url);
    });

    it.each([
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      '  javascript:alert(1)',
      '\tjava\nscript:alert(1)',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
    ])('should drop the unsafe URL %j', async (url) => {
      (get as jest.Mock).mockResolvedValue(configWith(url, url));

      const result = await getLoginBranding();

      expect(result.logo).toBeUndefined();
      expect(result.helpLinkUrl).toBeUndefined();
      expect(result.adminLinkUrl).toBeUndefined();
    });

    it.each(['mailto:support@example.org', 'tel:+911234567890'])(
      'should allow %s as the help and admin links only',
      async (url) => {
        (get as jest.Mock).mockResolvedValue(configWith(url, url));

        const result = await getLoginBranding();

        expect(result.helpLinkUrl).toBe(url);
        expect(result.adminLinkUrl).toBe(url);
        expect(result.logo).toBeUndefined();
      },
    );
  });

  it('should read the help guide and admin links independently', async () => {
    (get as jest.Mock).mockResolvedValueOnce({
      helpLink: { url: 'https://help.example.org' },
    });
    await expect(getLoginBranding()).resolves.toEqual({
      ...DEFAULTS,
      helpLinkUrl: 'https://help.example.org',
    });

    (get as jest.Mock).mockResolvedValueOnce({
      adminLink: { url: 'mailto:admin@example.org' },
    });
    await expect(getLoginBranding()).resolves.toEqual({
      ...DEFAULTS,
      adminLinkUrl: 'mailto:admin@example.org',
    });
  });

  it('should treat the empty adminLink url shipped in the config repos as absent', async () => {
    (get as jest.Mock).mockResolvedValue({
      loginPage: { logo: '/bahmni_config/openmrs/apps/home/logo.png' },
      helpLink: {
        url: 'https://bahmni.atlassian.net/wiki/display/BAH/Bahmni+Home',
      },
      adminLink: { url: '' },
    });

    await expect(getLoginBranding()).resolves.toEqual({
      ...DEFAULTS,
      logo: '/bahmni_config/openmrs/apps/home/logo.png',
      helpLinkUrl: 'https://bahmni.atlassian.net/wiki/display/BAH/Bahmni+Home',
    });
  });

  it('should resolve with defaults when the file is missing (404)', async () => {
    (get as jest.Mock).mockRejectedValue(new Error('Not Found'));

    await expect(getLoginBranding()).resolves.toEqual(DEFAULTS);
  });

  it('should resolve with defaults on a network error', async () => {
    (get as jest.Mock).mockRejectedValue(new Error('Network Error'));

    await expect(getLoginBranding()).resolves.toEqual(DEFAULTS);
  });

  it.each([
    ['an HTML string', '<html></html>'],
    ['null', null],
    ['an array', []],
    ['a number', 3],
  ])('should resolve with defaults when the body is %s', async (_, body) => {
    (get as jest.Mock).mockResolvedValue(body);

    await expect(getLoginBranding()).resolves.toEqual(DEFAULTS);
  });

  it('should not share state between calls', async () => {
    (get as jest.Mock).mockRejectedValue(new Error('Not Found'));

    const first = await getLoginBranding();
    first.logo = '/mutated.png';

    await expect(getLoginBranding()).resolves.toEqual(DEFAULTS);
  });
});
