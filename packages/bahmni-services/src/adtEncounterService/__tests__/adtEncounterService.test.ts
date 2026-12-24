import {
  createAdtEncounter,
  createDischargeEncounter,
  endVisitAndCreateAdtEncounter,
} from '../adtEncounterService';
import type { AdtDischargeRequest, AdtEncounterRequest } from '../models';

const mockPost = jest.fn();

jest.mock('../../api', () => ({
  post: (...args: unknown[]) => mockPost(...args),
}));

const body: AdtEncounterRequest = {
  patientUuid: 'p1',
  encounterTypeUuid: 'admission-uuid',
  visitTypeUuid: 'ipd-uuid',
  observations: [],
  locationUuid: 'loc-1',
  providers: [{ uuid: 'pr-1' }],
};

const response = { encounterUuid: 'e1', visitUuid: 'v1', patientUuid: 'p1' };

describe('adtEncounterService', () => {
  beforeEach(() => {
    mockPost.mockReset();
  });

  describe('createAdtEncounter', () => {
    it('BM-ADMIT-09: posts the six-key body to bahmnicore/bahmniencounter and returns the response as sent', async () => {
      mockPost.mockResolvedValueOnce(response);

      await expect(createAdtEncounter(body)).resolves.toBe(response);
      expect(mockPost).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/bahmnicore/bahmniencounter',
        body,
      );
    });
  });

  describe('endVisitAndCreateAdtEncounter', () => {
    it('BM-ADMIT-14: posts the same body to endVisitAndCreateEncounter with the visit uuid as a query parameter', async () => {
      mockPost.mockResolvedValueOnce(response);

      await expect(
        endVisitAndCreateAdtEncounter('old-visit', body),
      ).resolves.toBe(response);
      expect(mockPost).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/bahmnicore/visit/endVisitAndCreateEncounter',
        body,
        { params: { visitUuid: 'old-visit' } },
      );
    });
  });

  describe('createDischargeEncounter', () => {
    it('BM-DISCH-06: posts the discharge body to bahmnicore/discharge', async () => {
      mockPost.mockResolvedValueOnce(response);
      const dischargeBody: AdtDischargeRequest = {
        patientUuid: 'p1',
        encounterTypeUuid: 'discharge-uuid',
        observations: [],
        locationUuid: 'loc-1',
        providers: [{ uuid: 'pr-1' }],
      };

      await expect(createDischargeEncounter(dischargeBody)).resolves.toBe(
        response,
      );
      expect(mockPost).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/bahmnicore/discharge',
        dischargeBody,
      );
    });
  });
});
