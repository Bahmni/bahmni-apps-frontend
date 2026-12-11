import { Location as FHIRLocation } from 'fhir/r4';
import { get } from '../../api';
import {
  LOCATION_BY_TAG_URL,
  FHIR_LOCATION_BY_TAG_URL,
  FHIR_LOCATIONS_BY_IDS_URL,
} from '../constants';
import {
  getLocationByTag,
  getFHIRLocationsByTag,
  getFHIRLocationsByUuids,
} from '../locationService';
import {
  mockLocationResponse,
  mockEmptyLocationResponse,
  mockFHIRLocationBundle,
  mockEmptyFHIRLocationBundle,
} from './__mocks__/mocks';

jest.mock('../../api');

describe('locationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getLocationByTag', () => {
    it.each([
      ['Login Location', mockLocationResponse, mockLocationResponse.results],
      ['Visit Location', mockEmptyLocationResponse, []],
    ])(
      'should fetch locations for tag "%s" and return results',
      async (tag, apiResponse, expected) => {
        (get as jest.Mock).mockResolvedValueOnce(apiResponse);

        const result = await getLocationByTag(tag);

        expect(get).toHaveBeenCalledWith(LOCATION_BY_TAG_URL(tag));
        expect(result).toEqual(expected);
      },
    );

    it('should return empty array when results is null', async () => {
      (get as jest.Mock).mockResolvedValueOnce({ results: null });

      const result = await getLocationByTag('Login Location');

      expect(result).toEqual([]);
    });

    it('should throw when API call fails', async () => {
      const mockError = new Error('API Error');
      (get as jest.Mock).mockRejectedValueOnce(mockError);

      await expect(getLocationByTag('Login Location')).rejects.toThrow(
        'API Error',
      );
      expect(get).toHaveBeenCalledWith(LOCATION_BY_TAG_URL('Login Location'));
    });
  });

  describe('getFHIRLocationsByTag', () => {
    it('should fetch locations from FHIR API and return FHIR Location Bundle', async () => {
      (get as jest.Mock).mockResolvedValueOnce(mockFHIRLocationBundle);

      const result = await getFHIRLocationsByTag('Appointment Location');

      expect(get).toHaveBeenCalledWith(
        FHIR_LOCATION_BY_TAG_URL('Appointment Location'),
      );
      expect(result).toEqual(mockFHIRLocationBundle);
    });

    it('should return empty FHIR bundle when no entries exist', async () => {
      (get as jest.Mock).mockResolvedValueOnce(mockEmptyFHIRLocationBundle);

      const result = await getFHIRLocationsByTag('Appointment Location');

      expect(result).toEqual(mockEmptyFHIRLocationBundle);
    });

    it('should throw when FHIR API call fails', async () => {
      const mockError = new Error('FHIR API Error');
      (get as jest.Mock).mockRejectedValueOnce(mockError);

      await expect(
        getFHIRLocationsByTag('Appointment Location'),
      ).rejects.toThrow('FHIR API Error');
      expect(get).toHaveBeenCalledWith(
        FHIR_LOCATION_BY_TAG_URL('Appointment Location'),
      );
    });
  });

  describe('getFHIRLocationsByUuids', () => {
    const fhirLocation = (id: string, country?: string): FHIRLocation => ({
      resourceType: 'Location',
      id,
      name: `Clinic ${id}`,
      address: country ? { country } : undefined,
    });

    it('should return an empty object without calling the API when no uuids are given', async () => {
      const result = await getFHIRLocationsByUuids([]);

      expect(result).toEqual({});
      expect(get).not.toHaveBeenCalled();
    });

    it('should call the API with a comma separated _id list', async () => {
      (get as jest.Mock).mockResolvedValueOnce({
        resourceType: 'Bundle',
        type: 'searchset',
      });

      await getFHIRLocationsByUuids(['l1', 'l2']);

      expect(get).toHaveBeenCalledWith(FHIR_LOCATIONS_BY_IDS_URL('l1,l2'));
      expect(FHIR_LOCATIONS_BY_IDS_URL('l1,l2')).toContain(
        '/Location?_id=l1,l2',
      );
    });

    it('should key the locations by id and skip entries without an id', async () => {
      (get as jest.Mock).mockResolvedValueOnce({
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [
          { resource: fhirLocation('l1', 'Kenya') },
          { resource: fhirLocation('l2', 'Uganda') },
          { resource: { resourceType: 'Location' } },
          {},
        ],
      });

      const result = await getFHIRLocationsByUuids(['l1', 'l2']);

      expect(Object.keys(result)).toEqual(['l1', 'l2']);
      expect(result['l2'].address?.country).toBe('Uganda');
    });
  });
});
