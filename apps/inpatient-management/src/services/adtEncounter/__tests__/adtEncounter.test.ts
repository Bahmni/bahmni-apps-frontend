import { post } from '@bahmni/services';
import {
  createAdmissionEncounter,
  endVisitAndCreateEncounter,
} from '../adtEncounter';
import type { AdmitRequest } from '../models';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  post: jest.fn(),
}));

const mockPost = post as jest.Mock;

const body: AdmitRequest = {
  patientUuid: 'p1',
  encounterTypeUuid: 'admission-uuid',
  visitTypeUuid: 'ipd-uuid',
  observations: [],
  locationUuid: 'loc-1',
  providers: [{ uuid: 'pr-1' }],
};

const response = {
  encounterUuid: 'e1',
  visitUuid: 'v1',
  patientUuid: 'p1',
  encounterDateTime: 1,
  extra: 'dropped',
};

beforeEach(() => {
  mockPost.mockReset();
});

describe('createAdmissionEncounter', () => {
  it('BM-ADMIT-09: posts the six-key body to bahmnicore/bahmniencounter and returns only the encounter, visit and patient uuids', async () => {
    mockPost.mockResolvedValueOnce(response);

    await expect(createAdmissionEncounter(body)).resolves.toEqual({
      encounterUuid: 'e1',
      visitUuid: 'v1',
      patientUuid: 'p1',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/openmrs/ws/rest/v1/bahmnicore/bahmniencounter',
      body,
    );
  });

  it('BM-ADMIT-09 (B-03): a response that carries only the encounter uuid still maps, the patient being the one of the request', async () => {
    mockPost.mockResolvedValueOnce({ encounterUuid: 'e9' });

    await expect(createAdmissionEncounter(body)).resolves.toEqual({
      encounterUuid: 'e9',
      visitUuid: '',
      patientUuid: 'p1',
    });
  });

  it('BM-ADMIT-09: a response without an encounter uuid rejects, so no bed is ever assigned under an unknown encounter', async () => {
    mockPost.mockResolvedValueOnce({ visitUuid: 'v1' });

    await expect(createAdmissionEncounter(body)).rejects.toThrow();
  });
});

describe('endVisitAndCreateEncounter', () => {
  it('BM-ADMIT-14: posts the same body to endVisitAndCreateEncounter with the old visit uuid as a query parameter', async () => {
    mockPost.mockResolvedValueOnce(response);

    await expect(
      endVisitAndCreateEncounter('old-visit', body),
    ).resolves.toEqual({
      encounterUuid: 'e1',
      visitUuid: 'v1',
      patientUuid: 'p1',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/openmrs/ws/rest/v1/bahmnicore/visit/endVisitAndCreateEncounter',
      body,
      { params: { visitUuid: 'old-visit' } },
    );
  });
});
