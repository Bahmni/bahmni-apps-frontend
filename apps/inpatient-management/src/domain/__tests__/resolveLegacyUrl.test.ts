import { resolveLegacyUrl } from '../legacyUrl';

const ORIGIN = 'https://h';

describe('resolveLegacyUrl', () => {
  it.each([
    ['/x', '/x'],
    ['https://h/x', '/x'],
    ['../a/#/b', '/bahmni/a/#/b'],
    ['#/b', '/bahmni/bedmanagement/#/b'],
  ])(
    'BM-LINK-37, BM-LINK-12: %s is a same-origin target %s',
    (url, expected) => {
      const resolved = resolveLegacyUrl(url, ORIGIN);

      expect(resolved?.origin).toBe(ORIGIN);
      expect(`${resolved?.pathname}${resolved?.hash}`).toBe(expected);
    },
  );

  it.each([
    ['https://other/x'],
    ['javascript:x'],
    ['//other/x'],
    ['data:text/html,x'],
    ['http://'],
  ])(
    'BM-LINK-37, BM-LINK-14: %s is rejected (another origin, not http(s), or not a URL)',
    (url) => {
      expect(resolveLegacyUrl(url, ORIGIN)).toBeNull();
    },
  );

  it('BM-LINK-38: the legacy default url resolves to the legacy dashboard path and a custom base path is honoured', () => {
    const filled = '../bedmanagement/#/patient/p/visit/v/dashboard';

    expect(resolveLegacyUrl(filled, ORIGIN)?.href).toBe(
      'https://h/bahmni/bedmanagement/#/patient/p/visit/v/dashboard',
    );
    expect(resolveLegacyUrl('#/b', ORIGIN, '/legacy/app/')?.href).toBe(
      'https://h/legacy/app/#/b',
    );
  });
});
