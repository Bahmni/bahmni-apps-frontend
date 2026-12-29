import { toEncounterConfig } from '../encounterConfigMapper';

describe('toEncounterConfig', () => {
  it('FR-DATA-023: returns the configuration as it is', () => {
    const config = {
      visitTypes: { IPD: 'v1' },
      encounterTypes: { ADMISSION: 'u1' },
    };

    expect(toEncounterConfig(config)).toEqual(config);
  });

  it('B-03: a configuration without encounter types has none', () => {
    expect(toEncounterConfig({ visitTypes: { IPD: 'v1' } })).toEqual({
      visitTypes: { IPD: 'v1' },
      encounterTypes: {},
    });
  });
});
