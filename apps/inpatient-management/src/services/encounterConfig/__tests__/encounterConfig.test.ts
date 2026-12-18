import { get } from '@bahmni/services';
import { getEncounterConfig } from '../encounterConfig';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
}));

describe('getEncounterConfig', () => {
  it('FR-DATA-023: asks for the registration concepts of the encounter configuration and returns it as is', async () => {
    const config = {
      visitTypes: { IPD: 'v1' },
      encounterTypes: { ADMISSION: 'u1' },
    };
    (get as jest.Mock).mockResolvedValueOnce(config);

    await expect(getEncounterConfig()).resolves.toEqual(config);
    expect(get).toHaveBeenCalledWith(
      '/openmrs/ws/rest/v1/bahmnicore/config/bahmniencounter',
      { params: { callerContext: 'REGISTRATION_CONCEPTS' } },
    );
  });
});
