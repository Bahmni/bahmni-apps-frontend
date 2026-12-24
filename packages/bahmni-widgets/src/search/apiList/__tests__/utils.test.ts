import { ApiListConfig } from '../models';
import {
  extractRows,
  filterRowsBySearch,
  getReferencedPlaceholders,
  getToday,
  hasUnknownPlaceholder,
  resolveRequest,
} from '../utils';

const baseConfig: ApiListConfig = {
  url: '/openmrs/ws/rest/v1/bahmnicore/sql',
  params: {
    q: 'emrapi.sqlSearch.activePatientsByProvider',
    v: 'full',
    location_uuid: '{locationUuid}',
    provider_uuid: '{providerUuid}',
  },
  pageSize: 10,
  resultFields: [{ translationKey: 'NAME', expression: 'name' }],
};

describe('apiList utils', () => {
  describe('resolveRequest', () => {
    it('keeps a url without placeholders and fills params', () => {
      expect(
        resolveRequest(baseConfig, {
          locationUuid: 'loc-1',
          providerUuid: 'prov-1',
        }),
      ).toEqual({
        url: '/openmrs/ws/rest/v1/bahmnicore/sql',
        params: {
          q: 'emrapi.sqlSearch.activePatientsByProvider',
          v: 'full',
          location_uuid: 'loc-1',
          provider_uuid: 'prov-1',
        },
      });
    });

    it('encodes placeholder values placed in the url path', () => {
      const result = resolveRequest(
        { ...baseConfig, url: '/openmrs/ws/fhir2/R4/Patient/{patientUuid}' },
        { patientUuid: 'a b/c', locationUuid: 'loc-1', providerUuid: 'prov-1' },
      );
      expect(result?.url).toBe('/openmrs/ws/fhir2/R4/Patient/a%20b%2Fc');
    });

    it('does not encode param values, the http client does', () => {
      const result = resolveRequest(
        { ...baseConfig, params: { date: '{today}' } },
        { today: '2026-12-07' },
      );
      expect(result?.params).toEqual({ date: '2026-12-07' });
    });

    it('blocks the request when a param placeholder has no value, so a scoped list is never fetched unscoped', () => {
      expect(resolveRequest(baseConfig, { locationUuid: 'loc-1' })).toBeNull();
    });

    it('drops a param whose placeholder has no value only when the config lists it as optional', () => {
      const result = resolveRequest(
        { ...baseConfig, optional: ['providerUuid'] },
        { locationUuid: 'loc-1' },
      );
      expect(result?.params).toEqual({
        q: 'emrapi.sqlSearch.activePatientsByProvider',
        v: 'full',
        location_uuid: 'loc-1',
      });
    });

    it('still blocks the request when a placeholder that is not optional has no value', () => {
      expect(
        resolveRequest(
          { ...baseConfig, optional: ['providerUuid'] },
          { providerUuid: 'prov-1' },
        ),
      ).toBeNull();
    });

    it('keeps a param whose optional placeholder has a value', () => {
      const result = resolveRequest(
        { ...baseConfig, optional: ['providerUuid'] },
        { locationUuid: 'loc-1', providerUuid: 'prov-1' },
      );
      expect(result?.params).toEqual({
        q: 'emrapi.sqlSearch.activePatientsByProvider',
        v: 'full',
        location_uuid: 'loc-1',
        provider_uuid: 'prov-1',
      });
    });

    it('does not let optional relax a placeholder in the url or in requires', () => {
      expect(
        resolveRequest(
          { ...baseConfig, url: '/x/{patientUuid}', optional: ['patientUuid'] },
          { locationUuid: 'loc-1', providerUuid: 'prov-1' },
        ),
      ).toBeNull();
      expect(
        resolveRequest(
          {
            ...baseConfig,
            requires: ['providerUuid'],
            optional: ['providerUuid'],
          },
          { locationUuid: 'loc-1' },
        ),
      ).toBeNull();
    });

    it('blocks the request when a url placeholder has no value', () => {
      expect(
        resolveRequest(
          { ...baseConfig, url: '/x/{patientUuid}' },
          { locationUuid: 'loc-1' },
        ),
      ).toBeNull();
    });

    it('blocks the request when a required value is missing', () => {
      expect(
        resolveRequest(
          { ...baseConfig, requires: ['providerUuid'] },
          { locationUuid: 'loc-1' },
        ),
      ).toBeNull();
    });

    it('treats an empty string value as missing', () => {
      expect(
        resolveRequest(
          { ...baseConfig, requires: ['locationUuid'] },
          { locationUuid: '' },
        ),
      ).toBeNull();
    });
  });

  describe('placeholders', () => {
    it('lists placeholders from url, params and requires', () => {
      expect(
        getReferencedPlaceholders({
          ...baseConfig,
          url: '/x/{patientUuid}',
          requires: ['locationUuid'],
        }),
      ).toEqual([
        'patientUuid',
        'locationUuid',
        'providerUuid',
        'locationUuid',
      ]);
    });

    it.each(['{foo}', '{LocationUuid}', '{today }x{unknown}'])(
      'flags %s as unknown',
      (value) => {
        expect(
          hasUnknownPlaceholder({ ...baseConfig, params: { a: value } }),
        ).toBe(true);
      },
    );

    it('does not treat braces inside a JSON string param as a placeholder', () => {
      expect(
        hasUnknownPlaceholder({
          ...baseConfig,
          params: { additionalParams: '{"tests": "\'Blood Pressure\'"}' },
        }),
      ).toBe(false);
    });

    it('accepts the four supported names', () => {
      expect(
        hasUnknownPlaceholder({
          ...baseConfig,
          url: '/x/{patientUuid}',
          params: {
            a: '{locationUuid}',
            b: '{providerUuid}',
            c: '{today}',
          },
        }),
      ).toBe(false);
    });
  });

  describe('getToday', () => {
    it('formats the local date as yyyy-MM-dd', () => {
      expect(getToday(new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07');
    });
  });

  describe('extractRows', () => {
    it('returns an array response as is', async () => {
      const rows = [{ name: 'A' }];
      await expect(extractRows(rows)).resolves.toBe(rows);
    });

    it('rejects a non-array response when no rows expression is set', async () => {
      await expect(extractRows({ entry: [] })).rejects.toThrow();
    });

    it('evaluates the rows expression', async () => {
      await expect(
        extractRows(
          { entry: [{ resource: { id: '1' } }, { resource: { id: '2' } }] },
          'entry.resource',
        ),
      ).resolves.toEqual([{ id: '1' }, { id: '2' }]);
    });

    it('wraps a single match and returns an empty list for no match', async () => {
      await expect(
        extractRows({ entry: [{ resource: { id: '1' } }] }, 'entry.resource'),
      ).resolves.toEqual([{ id: '1' }]);
      await expect(extractRows({}, 'entry.resource')).resolves.toEqual([]);
    });
  });

  describe('filterRowsBySearch', () => {
    const rows = [
      { identifier: 'ABC200004', name: 'Abdi Iticha' },
      { identifier: 'ABC200005', name: 'Amina Yusuf' },
      { identifier: 'XYZ1', name: null },
    ];

    it('returns all rows for an empty or blank term', () => {
      expect(filterRowsBySearch(rows, '', ['identifier', 'name'])).toBe(rows);
      expect(filterRowsBySearch(rows, '   ', ['identifier', 'name'])).toBe(
        rows,
      );
    });

    it('matches name case-insensitively', () => {
      expect(filterRowsBySearch(rows, 'AMINA', ['identifier', 'name'])).toEqual(
        [rows[1]],
      );
    });

    it('matches identifier', () => {
      expect(
        filterRowsBySearch(rows, 'abc20000', ['identifier', 'name']),
      ).toEqual([rows[0], rows[1]]);
    });

    it('only searches the given columns', () => {
      expect(filterRowsBySearch(rows, 'amina', ['identifier'])).toEqual([]);
    });

    it('supports dotted paths and tolerates missing values', () => {
      const nested = [{ a: { b: 'Deep' } }, { a: null }, {}];
      expect(filterRowsBySearch(nested, 'deep', ['a.b'])).toEqual([nested[0]]);
    });
  });
});
