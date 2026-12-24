import { formatLegacyUrl } from '../legacyUrl';

describe('formatLegacyUrl', () => {
  it('BM-LINK-32: a url without tokens is returned trimmed; tokens are replaced in order', () => {
    expect(formatLegacyUrl('  /plain/path  ', {})).toEqual({
      url: '/plain/path',
      unresolved: [],
      empty: [],
    });
    expect(
      formatLegacyUrl('/p/{{patientUuid}}/v/{{visitUuid}}', {
        patientUuid: 'p1',
        visitUuid: 'v1',
      }).url,
    ).toBe('/p/p1/v/v1');
  });

  it('BM-LINK-33: the key between the braces is trimmed', () => {
    expect(
      formatLegacyUrl('/p/{{ patientUuid }}', { patientUuid: 'p1' }).url,
    ).toBe('/p/p1');
  });

  it('BM-LINK-34: a value is inserted literally (no $ replacement patterns) and percent-encoded', () => {
    expect(
      formatLegacyUrl('/x/{{a}}/{{b}}/{{c}}', {
        a: '$& $1',
        b: 'a/b?c d',
        c: 42,
      }).url,
    ).toBe('/x/%24%26%20%241/a%2Fb%3Fc%20d/42');
  });

  it('BM-LINK-35, BM-LINK-15: "" is substituted by "" and listed in empty only; undefined, null and a missing key are substituted by "" (never the text undefined or null) and listed in unresolved', () => {
    expect(
      formatLegacyUrl('/v/{{visitUuid}}/{{b}}/{{c}}/{{d}}', {
        visitUuid: '',
        b: undefined,
        c: null,
      }),
    ).toEqual({
      url: '/v////',
      unresolved: ['b', 'c', 'd'],
      empty: ['visitUuid'],
    });
  });

  it('BM-LINK-20: a token that occurs twice is replaced twice and reported once', () => {
    const result = formatLegacyUrl('/{{a}}/{{a}}/{{missing}}/{{missing}}', {
      a: 'x',
    });

    expect(result.url).toBe('/x/x//');
    expect(result.unresolved).toEqual(['missing']);
  });

  it.each([
    ['__proto__', '{{__proto__}}'],
    ['constructor', '{{constructor}}'],
    ['toString', '{{toString}}'],
  ])(
    'R-53, BM-LINK-35: the hostile token key %s resolves no inherited member and is reported unresolved',
    (_label, url) => {
      const result = formatLegacyUrl(`/x/${url}`, { patientUuid: 'p' });

      expect(result.url).toBe('/x/');
      expect(result.unresolved).toEqual([url.slice(2, -2).trim()]);
      expect(result.empty).toEqual([]);
    },
  );

  it.each([
    ['__proto__', '{{__proto__}}'],
    ['constructor', '{{constructor}}'],
    ['toString', '{{toString}}'],
  ])(
    'R-53, BM-LINK-36: the hostile query-parameter key %s resolves no inherited member',
    (_label, url) => {
      const result = formatLegacyUrl(
        `/x/${url}`,
        {},
        { useQueryParams: true, queryParams: {} },
      );

      expect(result.url).toBe('/x/');
      expect(result.unresolved).toEqual([url.slice(2, -2)]);
    },
  );

  it('BM-LINK-36: with useQueryParams a missing value is looked up in queryParams, else it is unresolved and ""', () => {
    expect(
      formatLegacyUrl(
        '/{{a}}/{{b}}/{{zero}}',
        { zero: 0 },
        { useQueryParams: true, queryParams: { a: 'q 1' } },
      ),
    ).toEqual({ url: '/q%201//0', unresolved: ['b'], empty: [] });
  });
});
