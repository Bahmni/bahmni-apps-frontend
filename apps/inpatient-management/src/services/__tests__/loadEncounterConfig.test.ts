import { getVisitTypes } from '@bahmni/services';
import { QueryClient } from '@tanstack/react-query';
import { queryClientConfig } from '../../config/tanstackQuery';
import { inpatientKeys } from '../../constants/queryKeys';
import { toEncounterConfig } from '../../domain/mappers/encounterConfigMapper';
import { loadEncounterConfig } from '../loadEncounterConfig';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getVisitTypes: jest.fn(),
}));

const mockGetVisitTypes = getVisitTypes as jest.Mock;
const RESPONSE = {
  visitTypes: { IPD: 'visit-type-uuid' },
  encounterTypes: { ADMISSION: 'adm-uuid', DISCHARGE: 'dis-uuid' },
};

// The app's own client defaults (a 5 minute staleTime), which is what makes the second load a cache hit.
const newClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { ...queryClientConfig.defaultOptions?.queries, retry: false },
    },
  });

describe('loadEncounterConfig', () => {
  it('maps the visit-types response and stores it under the encounter-config key', async () => {
    const client = newClient();
    mockGetVisitTypes.mockResolvedValue(RESPONSE);

    const config = await loadEncounterConfig(client);

    expect(config).toEqual(toEncounterConfig(RESPONSE));
    expect(client.getQueryData(inpatientKeys.encounterConfig())).toEqual(
      config,
    );
  });

  it('serves a second call from the cache without another request', async () => {
    const client = newClient();
    mockGetVisitTypes.mockClear();
    mockGetVisitTypes.mockResolvedValue(RESPONSE);

    await loadEncounterConfig(client);
    await loadEncounterConfig(client);

    expect(mockGetVisitTypes).toHaveBeenCalledTimes(1);
  });

  it('rejects when the request fails, so a chain stops before any write', async () => {
    mockGetVisitTypes.mockRejectedValue(new Error('boom'));

    await expect(loadEncounterConfig(newClient())).rejects.toThrow('boom');
  });
});
