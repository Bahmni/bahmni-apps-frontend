import { EpisodeOfCare } from 'fhir/r4';
import { get } from '../../api';
import { mockEOCBundle } from '../__mocks__/episodeOfCareMocks';
import {
  EOC_BY_PATIENTS_URL,
  EOC_BY_UUID_URL,
  EOC_ENCOUNTERS_URL,
} from '../constants';
import {
  getEncountersAndVisitsForEOC,
  getEpisodeOfCare,
  getEpisodesOfCareByPatientIds,
} from '../episodeOfCareService';

jest.mock('../../api');
const mockedGet = get as jest.MockedFunction<typeof get>;

describe('episodeOfCareService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getEncountersForEOC', () => {
    it('should fetch encounters for a single EOC ID', async () => {
      const eocId = 'eoc-123';
      mockedGet.mockResolvedValueOnce(mockEOCBundle);

      await getEncountersAndVisitsForEOC([eocId]);

      expect(mockedGet).toHaveBeenCalledWith(EOC_ENCOUNTERS_URL(eocId));
    });

    it('should fetch encounters for multiple EOC IDs', async () => {
      const eocIds = ['eoc-123', 'eoc-456'];
      const expectedJoinedIds = 'eoc-123,eoc-456';
      mockedGet.mockResolvedValueOnce(mockEOCBundle);

      await getEncountersAndVisitsForEOC(eocIds);

      expect(mockedGet).toHaveBeenCalledWith(
        EOC_ENCOUNTERS_URL(expectedJoinedIds),
      );
    });

    it('should return unique visit UUIDs and encounter UUIDs', async () => {
      const eocId = 'eoc-123';
      mockedGet.mockResolvedValueOnce(mockEOCBundle);

      const result = await getEncountersAndVisitsForEOC([eocId]);

      expect(result).toEqual({
        visitUuids: ['visit-789'], // Should be deduplicated - both encounters have same visit
        encounterUuids: ['encounter-456', 'encounter-457'],
      });
    });

    it('should handle encounters without partOf reference', async () => {
      const bundleWithoutPartOf = {
        ...mockEOCBundle,
        entry: [
          ...mockEOCBundle.entry.slice(0, 1), // Keep the EpisodeOfCare entry
          {
            fullUrl:
              'http://localhost/openmrs/ws/fhir2/R4/Encounter/encounter-456',
            resource: {
              resourceType: 'Encounter' as const,
              id: 'encounter-456',
              // No partOf reference
              episodeOfCare: [
                {
                  reference: 'EpisodeOfCare/eoc-123',
                },
              ],
            },
          },
        ],
      };

      const eocId = 'eoc-123';
      mockedGet.mockResolvedValueOnce(bundleWithoutPartOf);

      const result = await getEncountersAndVisitsForEOC([eocId]);

      expect(result).toEqual({
        visitUuids: [], // No visit UUIDs because no partOf reference
        encounterUuids: ['encounter-456'],
      });
    });

    it('should handle empty array input', async () => {
      const eocIds: string[] = [];
      const expectedJoinedIds = '';
      mockedGet.mockResolvedValueOnce({
        resourceType: 'Bundle',
        type: 'searchset',
        total: 0,
        entry: [],
      });

      await expect(getEncountersAndVisitsForEOC(eocIds)).rejects.toThrow(
        'No episode of care found for the provided UUIDs: ',
      );

      expect(mockedGet).toHaveBeenCalledWith(
        EOC_ENCOUNTERS_URL(expectedJoinedIds),
      );
    });

    it('should handle bundle with no entries', async () => {
      const eocId = 'eoc-123';
      mockedGet.mockResolvedValueOnce({
        resourceType: 'Bundle',
        type: 'searchset',
        total: 1,
        entry: undefined,
      });

      const result = await getEncountersAndVisitsForEOC([eocId]);

      expect(result).toEqual({ visitUuids: [], encounterUuids: [] });
    });

    it('should filter out non-Encounter resources', async () => {
      const bundleWithMixedResources = {
        resourceType: 'Bundle' as const,
        id: 'mixed-bundle',
        type: 'searchset' as const,
        total: 3,
        entry: [
          {
            fullUrl:
              'http://localhost/openmrs/ws/fhir2/R4/EpisodeOfCare/eoc-123',
            resource: {
              resourceType: 'EpisodeOfCare' as const,
              id: 'eoc-123',
            },
          },
          {
            fullUrl: 'http://localhost/openmrs/ws/fhir2/R4/Patient/patient-123',
            resource: {
              resourceType: 'Patient' as const,
              id: 'patient-123',
            },
          },
          {
            fullUrl:
              'http://localhost/openmrs/ws/fhir2/R4/Encounter/encounter-456',
            resource: {
              resourceType: 'Encounter' as const,
              id: 'encounter-456',
              partOf: {
                reference: 'Visit/visit-789',
              },
            },
          },
        ],
      };

      const eocId = 'eoc-123';
      mockedGet.mockResolvedValueOnce(bundleWithMixedResources);

      const result = await getEncountersAndVisitsForEOC([eocId]);

      expect(result).toEqual({
        visitUuids: ['visit-789'],
        encounterUuids: ['encounter-456'],
      });
    });

    it('should throw error when bundle total is 0', async () => {
      const eocIds = ['invalid-eoc-123'];
      mockedGet.mockResolvedValueOnce({
        resourceType: 'Bundle',
        type: 'searchset',
        total: 0,
        entry: [],
      });

      await expect(getEncountersAndVisitsForEOC(eocIds)).rejects.toThrow(
        'No episode of care found for the provided UUIDs: invalid-eoc-123',
      );
    });
  });

  describe('getEpisodeOfCare', () => {
    const episodeUUID = '8bb0e948-a3a1-495b-aa8d-a97e97119a59';

    it('should return episodeOfCare resource', async () => {
      mockedGet.mockResolvedValueOnce(mockEOCBundle);
      await getEpisodeOfCare(episodeUUID);
      expect(mockedGet).toHaveBeenCalledWith(EOC_BY_UUID_URL(episodeUUID));
    });
  });

  describe('getEpisodesOfCareByPatientIds', () => {
    const eoc = (id: string, patientUuid?: string): EpisodeOfCare => ({
      resourceType: 'EpisodeOfCare',
      id,
      status: 'active',
      patient: {
        reference: patientUuid ? `Patient/${patientUuid}` : undefined,
      },
    });

    it('should return an empty object without calling the API when no ids are given', async () => {
      const result = await getEpisodesOfCareByPatientIds([]);

      expect(result).toEqual({});
      expect(mockedGet).not.toHaveBeenCalled();
    });

    it('should call the API with a comma separated patient list', async () => {
      mockedGet.mockResolvedValueOnce({
        resourceType: 'Bundle',
        type: 'searchset',
      });

      await getEpisodesOfCareByPatientIds(['p1', 'p2']);

      expect(mockedGet).toHaveBeenCalledWith(EOC_BY_PATIENTS_URL('p1,p2'));
      expect(EOC_BY_PATIENTS_URL('p1,p2')).toContain(
        '/EpisodeOfCare?patient=p1,p2',
      );
    });

    it('should group the episodes by patient uuid', async () => {
      mockedGet.mockResolvedValueOnce({
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [
          { resource: eoc('e1', 'p1') },
          { resource: eoc('e2', 'p2') },
          { resource: eoc('e3', 'p1') },
        ],
      });

      const result = await getEpisodesOfCareByPatientIds(['p1', 'p2']);

      expect(result['p1'].map((e) => e.id)).toEqual(['e1', 'e3']);
      expect(result['p2'].map((e) => e.id)).toEqual(['e2']);
    });

    it('should ignore non EpisodeOfCare entries and episodes without a patient reference', async () => {
      mockedGet.mockResolvedValueOnce({
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [
          { resource: eoc('e1', 'p1') },
          { resource: { resourceType: 'OperationOutcome', issue: [] } },
          { resource: eoc('e2') },
          {},
        ],
      });

      const result = await getEpisodesOfCareByPatientIds(['p1']);

      expect(Object.keys(result)).toEqual(['p1']);
      expect(result['p1'].map((e) => e.id)).toEqual(['e1']);
    });

    it('should return an empty object when the bundle has no entries', async () => {
      mockedGet.mockResolvedValueOnce({ resourceType: 'Bundle' });

      expect(await getEpisodesOfCareByPatientIds(['p1'])).toEqual({});
    });
  });
});
