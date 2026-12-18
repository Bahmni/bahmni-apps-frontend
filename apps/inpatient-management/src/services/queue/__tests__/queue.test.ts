import { get } from '@bahmni/services';
import { getQueueRows } from '../queue';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
}));

const mockGet = get as jest.Mock;

beforeEach(() => mockGet.mockReset());

describe('getQueueRows', () => {
  it('FR-DATA-024: sends the handler and the login location, adding the provider and the extra params only when given', async () => {
    mockGet.mockResolvedValue([]);

    await getQueueRows(
      { id: 'toAdmit', searchHandler: 'emrapi.sqlSearch.toAdmit' },
      { loginLocationUuid: 'L1' },
    );
    expect(mockGet).toHaveBeenLastCalledWith(
      '/openmrs/ws/rest/v1/bahmnicore/sql',
      {
        params: {
          q: 'emrapi.sqlSearch.toAdmit',
          v: 'full',
          location_uuid: 'L1',
        },
      },
    );

    await getQueueRows(
      { id: 'adt', searchHandler: 'h', additionalParams: '{"a":1}' },
      { loginLocationUuid: 'L1', providerUuid: 'pr1' },
    );
    expect(mockGet).toHaveBeenLastCalledWith(
      '/openmrs/ws/rest/v1/bahmnicore/sql',
      {
        params: {
          q: 'h',
          v: 'full',
          location_uuid: 'L1',
          provider_uuid: 'pr1',
          additionalParams: '{"a":1}',
        },
      },
    );
  });

  it('BM-DATA-40: hasBeenAdmitted is a boolean whatever the SQL returns, and a missing column means not admitted', async () => {
    const row = (extra: Record<string, unknown>) => ({
      uuid: 'p',
      name: 'Jane',
      identifier: 'IQ1',
      ...extra,
    });
    mockGet.mockResolvedValue([
      row({ hasBeenAdmitted: 'true', activeVisitUuid: 'v1' }),
      row({ hasBeenAdmitted: true }),
      row({ hasBeenAdmitted: 'false' }),
      row({}),
    ]);

    const rows = await getQueueRows(
      { id: 'q', searchHandler: 'h' },
      { loginLocationUuid: 'L1' },
    );

    expect(rows.map((r) => r.hasBeenAdmitted)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(rows[0].activeVisitUuid).toBe('v1');
    expect(rows[3].activeVisitUuid).toBeNull();
  });
});
