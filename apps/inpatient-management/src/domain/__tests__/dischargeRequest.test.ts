import type { EncounterConfig } from '../../types/encounterConfig';
import {
  buildDischargeRequest,
  resolveDischargeEncounterType,
} from '../dischargeRequest';

const config: EncounterConfig = {
  visitTypes: { IPD: 'ipd-uuid' },
  encounterTypes: { DISCHARGE: 'discharge-uuid' },
};

const noteConcept = { uuid: 'c1', name: 'Adt Notes', dataType: 'Text' };

describe('dischargeRequest', () => {
  it('BM-DISCH-11: a configuration without DISCHARGE stops the chain with ENCOUNTER_TYPE_MISSING', () => {
    expect(
      resolveDischargeEncounterType({ ...config, encounterTypes: {} }),
    ).toEqual({ ok: false, code: 'ENCOUNTER_TYPE_MISSING' });
    expect(resolveDischargeEncounterType(config)).toEqual({
      ok: true,
      uuid: 'discharge-uuid',
    });
  });

  it('BM-DISCH-08, BM-DISCH-21: the body carries no visitTypeUuid and no visitUuid, and a missing practitioner uuid throws', () => {
    const body = buildDischargeRequest({
      patientUuid: 'p1',
      encounterTypeUuid: 'discharge-uuid',
      noteConcept,
      noteText: 'Recovered',
      locationUuid: 'loc-1',
      practitionerUuid: 'pr-1',
    });

    expect(Object.keys(body)).toEqual([
      'patientUuid',
      'encounterTypeUuid',
      'observations',
      'locationUuid',
      'providers',
    ]);
    expect(body.observations).toEqual([
      { concept: noteConcept, value: 'Recovered', groupMembers: [] },
    ]);
    expect(() =>
      buildDischargeRequest({
        patientUuid: 'p1',
        encounterTypeUuid: 'discharge-uuid',
        noteConcept: null,
        noteText: '',
        locationUuid: 'loc-1',
        practitionerUuid: '',
      }),
    ).toThrow();
  });
});
