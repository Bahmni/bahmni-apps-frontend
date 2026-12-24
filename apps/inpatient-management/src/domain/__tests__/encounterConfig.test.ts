import { getEncounterTypeUuid, getVisitTypeUuid } from '../encounterConfig';

describe('encounter configuration accessors', () => {
  const config = {
    encounterTypes: { ADMISSION: 'u1' },
    visitTypes: { IPD: 'v1' },
  };

  it('BM-DATA-38: returns the uuid by exact name and null for a missing or differently cased name', () => {
    expect(getEncounterTypeUuid(config, 'ADMISSION')).toBe('u1');
    expect(getEncounterTypeUuid(config, 'TRANSFER')).toBeNull();
    expect(getVisitTypeUuid(config, 'IPD')).toBe('v1');
    expect(getVisitTypeUuid(config, 'ipd')).toBeNull();
  });

  it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty', ''])(
    'R-53: the name "%s" is not a configured type, so both lookups give null',
    (name) => {
      expect(getVisitTypeUuid(config, name)).toBeNull();
      expect(getEncounterTypeUuid(config, name as 'ADMISSION')).toBeNull();
    },
  );
});
