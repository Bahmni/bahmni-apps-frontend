import type {
  AdtDischargeRequest,
  AdtEncounterRequest,
} from '@bahmni/services';
import { toAdmitResponse, toDischargeResponse } from '../adtEncounterMapper';

const body: AdtEncounterRequest = {
  patientUuid: 'p1',
  encounterTypeUuid: 'admission-uuid',
  visitTypeUuid: 'ipd-uuid',
  observations: [],
  locationUuid: 'loc-1',
  providers: [{ uuid: 'pr-1' }],
};

describe('toAdmitResponse', () => {
  it('returns only the encounter, visit and patient uuids', () => {
    const response = {
      encounterUuid: 'e1',
      visitUuid: 'v1',
      patientUuid: 'p1',
      encounterDateTime: 1,
      extra: 'dropped',
    };

    expect(toAdmitResponse(response, body)).toEqual({
      encounterUuid: 'e1',
      visitUuid: 'v1',
      patientUuid: 'p1',
    });
  });

  it('B-03: a response that carries only the encounter uuid still maps, the patient being the one of the request', () => {
    expect(toAdmitResponse({ encounterUuid: 'e9' }, body)).toEqual({
      encounterUuid: 'e9',
      visitUuid: '',
      patientUuid: 'p1',
    });
  });

  it('a response without an encounter uuid rejects, so no bed is ever assigned under an unknown encounter', () => {
    expect(() => toAdmitResponse({ visitUuid: 'v1' }, body)).toThrow();
  });
});

const dischargeBody: AdtDischargeRequest = {
  patientUuid: 'p1',
  encounterTypeUuid: 'discharge-uuid',
  observations: [],
  locationUuid: 'loc-1',
  providers: [{ uuid: 'pr-1' }],
};

describe('toDischargeResponse', () => {
  it('returns the encounter, visit and patient uuids with null defaults', () => {
    expect(
      toDischargeResponse(
        { encounterUuid: 'e1', visitUuid: 'v1' },
        dischargeBody,
      ),
    ).toEqual({ encounterUuid: 'e1', visitUuid: 'v1', patientUuid: 'p1' });
    expect(toDischargeResponse({ encounterUuid: 'e9' }, dischargeBody)).toEqual(
      {
        encounterUuid: 'e9',
        visitUuid: '',
        patientUuid: 'p1',
      },
    );
  });

  it('a response without an encounter uuid rejects, so no success is ever claimed', () => {
    expect(() =>
      toDischargeResponse({ visitUuid: 'v1' }, dischargeBody),
    ).toThrow();
  });
});
