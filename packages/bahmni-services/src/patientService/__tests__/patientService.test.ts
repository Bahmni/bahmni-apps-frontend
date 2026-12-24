import { Patient } from 'fhir/r4';
import { del, get, post } from '../../api';
import { PATIENT_NOT_FOUND_ERROR_KEY } from '../../errorHandling';
import { getUserLoginLocation } from '../../userService';
import { blobToDataUrl } from '../../utils';
import {
  PATIENT_RESOURCE_URL,
  PATIENT_LUCENE_SEARCH_URL,
  PATIENT_LUCENE_SEARCH_ENDPOINT,
  PATIENT_CUSTOM_ATTRIBUTE_SEARCH_URL,
  IDENTIFIER_TYPES_URL,
  APP_SETTINGS_URL,
  PRIMARY_IDENTIFIER_TYPE_PROPERTY,
  CREATE_PATIENT_URL,
  ADDRESS_HIERARCHY_URL,
  TELECOM_ATTRIBUTE_TYPE_MAP_PROPERTY,
  RELATED_PERSON_URL,
  RELATED_PERSONS_BY_PATIENT_URL,
  RELATED_PERSON_BY_ID_URL,
  FHIR_PATIENT_MATCH_URL,
  FHIR_PATIENT_RECORD_NON_DUPLICATE_URL,
} from '../constants';
import {
  getPatientById,
  formatPatientName,
  formatPatientAddress,
  formatPatientContact,
  formatPatientData,
  searchPatientByNameOrId,
  searchPatientsByAllIdentifiers,
  searchPatientByCustomAttribute,
  getFormattedPatientById,
  getPrimaryIdentifierType,
  getIdentifierData,
  createPatient,
  getGenders,
  getAddressHierarchyEntries,
  getPatientProfile,
  fetchPatientPhotoFromUrl,
  getTelecomAttributeTypeMap,
  parseTelecomAttributeTypeMap,
  getRelatedPersonsByPatient,
  createRelatedPerson,
  deleteRelatedPerson,
  matchFhirPatient,
  recordNonDuplicates,
} from '../patientService';

jest.mock('../../api');
const mockedGet = get as jest.MockedFunction<typeof get>;
const mockedPost = post as jest.MockedFunction<typeof post>;
const mockedDel = del as jest.MockedFunction<typeof del>;
jest.mock('../../userService');
jest.mock('../../utils');
const mockedBlobToDataUrl = blobToDataUrl as jest.MockedFunction<
  typeof blobToDataUrl
>;
const mockGetUserLoginLocation = getUserLoginLocation as jest.MockedFunction<
  typeof getUserLoginLocation
>;

describe('Patient Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getPatientById', () => {
    it('should call get with the correct patient URL', async () => {
      const patientUUID = '12345678-1234-1234-1234-123456789abc';
      const mockPatient = { resourceType: 'Patient', id: patientUUID };
      mockedGet.mockResolvedValueOnce(mockPatient);

      const result = await getPatientById(patientUUID);

      expect(mockedGet).toHaveBeenCalledWith(PATIENT_RESOURCE_URL(patientUUID));
      expect(result).toEqual(mockPatient);
    });

    it('should propagate errors from the API', async () => {
      const patientUUID = '12345678-1234-1234-1234-123456789abc';
      const mockError = new Error('API Error');
      mockedGet.mockRejectedValueOnce(mockError);

      await expect(getPatientById(patientUUID)).rejects.toThrow('API Error');
      expect(mockedGet).toHaveBeenCalledWith(PATIENT_RESOURCE_URL(patientUUID));
    });

    it('should throw patient not found for empty UUID', async () => {
      await expect(getPatientById('')).rejects.toThrow(
        PATIENT_NOT_FOUND_ERROR_KEY,
      );
      expect(mockedGet).not.toHaveBeenCalled();
    });

    it('should throw patient not found for whitespace-only UUID', async () => {
      await expect(getPatientById('   ')).rejects.toThrow(
        PATIENT_NOT_FOUND_ERROR_KEY,
      );
      expect(mockedGet).not.toHaveBeenCalled();
    });

    // A malformed UUID is rejected before any network call, so it must produce
    // the same translation key as a 400/404 — otherwise the caller cannot tell
    // "patient not found" apart from an unexpected failure.
    it('should throw patient not found for invalid UUID format', async () => {
      const invalidUUID = 'abc-not-uuid';

      await expect(getPatientById(invalidUUID)).rejects.toThrow(
        PATIENT_NOT_FOUND_ERROR_KEY,
      );
      expect(mockedGet).not.toHaveBeenCalled();
    });

    it('should throw patient not found for UUID with invalid characters', async () => {
      const invalidUUID = '12345678-1234-1234-1234-12345678ZZZZ';

      await expect(getPatientById(invalidUUID)).rejects.toThrow(
        PATIENT_NOT_FOUND_ERROR_KEY,
      );
      expect(mockedGet).not.toHaveBeenCalled();
    });

    it('should accept valid UUID with uppercase letters', async () => {
      const patientUUID = '12345678-1234-1234-1234-123456789ABC';
      const mockPatient = { resourceType: 'Patient', id: patientUUID };
      mockedGet.mockResolvedValueOnce(mockPatient);

      const result = await getPatientById(patientUUID);

      expect(mockedGet).toHaveBeenCalledWith(PATIENT_RESOURCE_URL(patientUUID));
      expect(result).toEqual(mockPatient);
    });

    it('should accept valid UUID with lowercase letters', async () => {
      const patientUUID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
      const mockPatient = { resourceType: 'Patient', id: patientUUID };
      mockedGet.mockResolvedValueOnce(mockPatient);

      const result = await getPatientById(patientUUID);

      expect(mockedGet).toHaveBeenCalledWith(PATIENT_RESOURCE_URL(patientUUID));
      expect(result).toEqual(mockPatient);
    });
  });

  describe('searchPatientByNameOrId', () => {
    it('should call get with the correct patient URL', async () => {
      const searchTerm = 'ABC200003';
      const mockLocationDetails = {
        name: 'Emergency',
        uuid: 'b5da9afd-b29a-4cbf-91c9-ccf2aa5f799e',
      };
      const mockPatientSearchResultBundle = {
        totalCount: 1,
        pageOfResults: [
          {
            uuid: '3e991686-4cab-443e-a03d-ffa40756a965',
            extraIdentifiers: null,
            personId: 13,
            deathDate: null,
            identifier: 'ABC200003',
            addressFieldValue: null,
            givenName: 'Jake',
            middleName: 'Charlie',
            familyName: 'Smith',
            gender: 'M',
            dateCreated: 1744775604000,
            activeVisitUuid: null,
            customAttribute:
              '{"phoneNumber" : "8645973159","alternatePhoneNumber" : "7548621593","email":"jake@example.com"}',
            patientProgramAttributeValue: null,
            hasBeenAdmitted: false,
            age: '57 years 8 months',
            birthDate: '16 Feb 1968',
          },
        ],
      };
      mockedGet.mockResolvedValueOnce(mockPatientSearchResultBundle);
      mockGetUserLoginLocation.mockReturnValue(mockLocationDetails);
      const result = await searchPatientByNameOrId(searchTerm);

      expect(mockedGet).toHaveBeenCalledWith(
        PATIENT_LUCENE_SEARCH_URL(
          searchTerm,
          'b5da9afd-b29a-4cbf-91c9-ccf2aa5f799e',
        ),
      );
      expect(result).toEqual(mockPatientSearchResultBundle);
    });
  });

  describe('formatPatientName', () => {
    it('should format patient name correctly', () => {
      const patient = {
        resourceType: 'Patient' as const,
        name: [{ given: ['John'], family: 'Doe' }],
      };

      const result = formatPatientName(patient);

      expect(result).toBe('John Doe');
    });

    it('should handle multiple given names', () => {
      const patient = {
        resourceType: 'Patient' as const,
        name: [{ given: ['John', 'Robert'], family: 'Doe' }],
      };

      const result = formatPatientName(patient);

      expect(result).toBe('John Robert Doe');
    });

    it('should handle missing family name', () => {
      const patient = {
        resourceType: 'Patient' as const,
        name: [{ given: ['John'] }],
      };

      const result = formatPatientName(patient);

      expect(result).toBe('John');
    });

    it('should handle missing given name', () => {
      const patient = {
        resourceType: 'Patient' as const,
        name: [{ family: 'Doe' }],
      };

      const result = formatPatientName(patient);

      expect(result).toBe('Doe');
    });

    it('should return null for empty name array', () => {
      const patient = {
        resourceType: 'Patient' as const,
        name: [],
      };

      const result = formatPatientName(patient);

      expect(result).toBeNull();
    });

    it('should return null for missing name property', () => {
      const patient = {
        resourceType: 'Patient' as const,
      };

      const result = formatPatientName(patient);

      expect(result).toBeNull();
    });

    it('should return null for empty name object', () => {
      const patient = {
        resourceType: 'Patient' as const,
        name: [{}],
      };

      const result = formatPatientName(patient);

      expect(result).toBeNull();
    });
  });

  describe('formatPatientAddress', () => {
    it('should format address correctly', () => {
      const address = {
        line: ['123 Main St'],
        city: 'Boston',
        state: 'MA',
        postalCode: '02115',
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, Boston, MA 02115');
    });

    it('should handle multiple address lines', () => {
      const address = {
        line: ['123 Main St', 'Apt 4B'],
        city: 'Boston',
        state: 'MA',
        postalCode: '02115',
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, Apt 4B, Boston, MA 02115');
    });

    it('should handle missing fields', () => {
      const address = {
        line: ['123 Main St'],
        city: 'Boston',
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, Boston');
    });

    it('should handle only city and state', () => {
      const address = {
        city: 'Boston',
        state: 'MA',
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('Boston, MA');
    });

    it('should handle only line and postalCode', () => {
      const address = {
        line: ['123 Main St'],
        postalCode: '02115',
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, 02115');
    });

    it('should handle empty strings for all fields', () => {
      const address = {
        line: [''],
        city: '',
        state: '',
        postalCode: '',
      };

      const result = formatPatientAddress(address);

      expect(result).toBeNull();
    });

    it('should clean up extra commas and spaces', () => {
      const address = {
        line: ['123 Main St'],
        city: '',
        state: 'MA',
        postalCode: '',
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, MA');
    });

    it('should return null for undefined address', () => {
      const result = formatPatientAddress(undefined);

      expect(result).toBeNull();
    });

    it('should return null for empty address object', () => {
      const address = {};

      const result = formatPatientAddress(address);

      expect(result).toBeNull();
    });

    it('should include address extensions in the formatted address', () => {
      const address = {
        line: ['123 Main St'],
        city: 'Boston',
        extension: [
          {
            url: 'http://example.org/fhir/StructureDefinition/address-details',
            extension: [
              {
                url: 'http://example.org/fhir/StructureDefinition/address-ward',
                valueString: 'Ward 12',
              },
              {
                url: 'http://example.org/fhir/StructureDefinition/address-village',
                valueString: 'Downtown',
              },
            ],
          },
        ],
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, Ward 12, Downtown, Boston');
    });

    it('should handle address with empty extensions array', () => {
      const address = {
        line: ['123 Main St'],
        city: 'Boston',
        extension: [],
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, Boston');
    });

    it('should handle address with malformed extensions', () => {
      const address = {
        line: ['123 Main St'],
        city: 'Boston',
        extension: [
          {
            url: 'http://example.org/fhir/StructureDefinition/address-details',
          },
        ],
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, Boston');
    });

    it('should handle address with nested extensions but no valueString', () => {
      const address = {
        line: ['123 Main St'],
        city: 'Boston',
        extension: [
          {
            url: 'http://example.org/fhir/StructureDefinition/address-details',
            extension: [
              {
                url: 'http://example.org/fhir/StructureDefinition/address-ward',
              },
            ],
          },
        ],
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, Boston');
    });

    it('should handle address with multiple extension groups', () => {
      const address = {
        line: ['123 Main St'],
        city: 'Boston',
        extension: [
          {
            url: 'http://example.org/fhir/StructureDefinition/address-details',
            extension: [
              {
                url: 'http://example.org/fhir/StructureDefinition/address-ward',
                valueString: 'Ward 12',
              },
            ],
          },
          {
            url: 'http://example.org/fhir/StructureDefinition/address-more-details',
            extension: [
              {
                url: 'http://example.org/fhir/StructureDefinition/address-landmark',
                valueString: 'Near Hospital',
              },
            ],
          },
        ],
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, Ward 12, Near Hospital, Boston');
    });

    it('should handle non-array extension property', () => {
      const address = {
        line: ['123 Main St'],
        city: 'Boston',

        extension: 'invalid' as any,
      };

      const result = formatPatientAddress(address);

      expect(result).toBe('123 Main St, Boston');
    });
  });

  describe('formatPatientContact', () => {
    it('should format telecom correctly', () => {
      const telecom = {
        system: 'phone' as const,
        value: '555-123-4567',
      };

      const result = formatPatientContact(telecom);

      expect(result).toBe('phone: 555-123-4567');
    });

    it('should return null for undefined telecom', () => {
      const result = formatPatientContact(undefined);

      expect(result).toBeNull();
    });

    it('should return null for missing system', () => {
      const telecom = {
        value: '555-123-4567',
      };

      const result = formatPatientContact(telecom);

      expect(result).toBeNull();
    });

    it('should return null for missing value', () => {
      const telecom = {
        system: 'phone' as const,
      };

      const result = formatPatientContact(telecom);

      expect(result).toBeNull();
    });
  });

  describe('formatPatientData', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      jest.useFakeTimers().setSystemTime(new Date('2025-03-24'));
    });
    it('should format complete patient data correctly', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        name: [{ given: ['John'], family: 'Doe' }],
        gender: 'male',
        birthDate: '1990-01-01',
        address: [
          {
            line: ['123 Main St'],
            city: 'Boston',
            state: 'MA',
            postalCode: '02115',
          },
        ],
        identifier: [
          {
            type: {
              text: 'MRN',
            },
            value: '123456',
          },
        ],
        telecom: [
          {
            system: 'phone',
            value: '555-123-4567',
          },
        ],
      };

      const result = formatPatientData(patient);
      const identifier = new Map<string, string>();
      identifier.set('MRN', '123456');

      expect(result).toEqual(
        expect.objectContaining({
          id: 'test-uuid',
          fullName: 'John Doe',
          givenName: 'John',
          familyName: 'Doe',
          gender: 'male',
          birthDate: '1990-01-01',
          birthtime: null,
          formattedAddress: '123 Main St, Boston, MA 02115',
          formattedContact: 'phone: 555-123-4567',
          identifiers: identifier,
          identifier: '123456',
        }),
      );
    });

    it('should handle patient with minimal data', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
      };

      const result = formatPatientData(patient);

      expect(result).toEqual(
        expect.objectContaining({
          id: 'test-uuid',
          fullName: null,
          givenName: null,
          familyName: null,
          gender: null,
          birthDate: null,
          birthtime: null,
          formattedAddress: null,
          formattedContact: null,
          identifiers: new Map<string, string>(),
          identifier: null,
        }),
      );
    });

    it('should handle patient with undefined id', () => {
      const patient: Patient = {
        resourceType: 'Patient',
      };

      const result = formatPatientData(patient);

      expect(result.id).toBe('');
    });

    it('should handle invalid identifier', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        name: [{ given: ['John'], family: 'Doe' }],
        gender: 'male',
        birthDate: '1990-01-01',
        address: [
          {
            line: ['123 Main St'],
            city: 'Boston',
            state: 'MA',
            postalCode: '02115',
          },
        ],
        identifier: [
          {
            value: '123456',
          },
        ],
        telecom: [
          {
            system: 'phone',
            value: '555-123-4567',
          },
        ],
      };

      const result = formatPatientData(patient);

      expect(result).toEqual(
        expect.objectContaining({
          id: 'test-uuid',
          fullName: 'John Doe',
          gender: 'male',
          birthDate: '1990-01-01',
          formattedAddress: '123 Main St, Boston, MA 02115',
          formattedContact: 'phone: 555-123-4567',
          identifiers: new Map<string, string>(),
          identifier: '123456',
        }),
      );
    });

    it('should handle patient with empty address array', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        address: [],
      };

      const result = formatPatientData(patient);

      expect(result.formattedAddress).toBeNull();
    });

    it('should handle patient with empty telecom array', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        telecom: [],
      };

      const result = formatPatientData(patient);

      expect(result.formattedContact).toBeNull();
    });

    it('should use the first address when multiple are provided', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        address: [
          {
            line: ['123 Main St'],
            city: 'Boston',
            state: 'MA',
            postalCode: '02115',
          },
          {
            line: ['456 Second St'],
            city: 'New York',
            state: 'NY',
            postalCode: '10001',
          },
        ],
      };

      const result = formatPatientData(patient);

      expect(result.formattedAddress).toBe('123 Main St, Boston, MA 02115');
    });

    it('should use the first telecom when multiple are provided', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        telecom: [
          {
            system: 'phone',
            value: '555-123-4567',
          },
          {
            system: 'email',
            value: 'john.doe@example.com',
          },
        ],
      };

      const result = formatPatientData(patient);

      expect(result.formattedContact).toBe('phone: 555-123-4567');
    });

    it('should handle malformed address data', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        address: [{}],
      };

      const result = formatPatientData(patient);

      expect(result.formattedAddress).toBeNull();
    });

    it('should handle malformed telecom data', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        telecom: [{}],
      };

      const result = formatPatientData(patient);

      expect(result.formattedContact).toBeNull();
    });

    it('should handle patient with address extensions', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        address: [
          {
            line: ['123 Main St'],
            city: 'Boston',
            extension: [
              {
                url: 'http://example.org/fhir/StructureDefinition/address-details',
                extension: [
                  {
                    url: 'http://example.org/fhir/StructureDefinition/address-ward',
                    valueString: 'Ward 12',
                  },
                ],
              },
            ],
          },
        ],
      };

      const result = formatPatientData(patient);

      expect(result.formattedAddress).toBe('123 Main St, Ward 12, Boston');
    });

    it('should handle patient with multiple identifiers', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        identifier: [
          {
            type: {
              text: 'MRN',
            },
            value: '123456',
          },
          {
            type: {
              text: 'SSN',
            },
            value: '999-99-9999',
          },
          {
            value: 'ABC123',
          },
        ],
      };

      const result = formatPatientData(patient);

      const expectedIdentifiers = new Map<string, string>();
      expectedIdentifiers.set('MRN', '123456');
      expectedIdentifiers.set('SSN', '999-99-9999');

      expect(result.identifiers).toEqual(expectedIdentifiers);
      expect(result.identifiers.size).toBe(2);
    });

    it('should handle patient with empty identifier array', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        identifier: [],
      };

      const result = formatPatientData(patient);

      expect(result.identifiers).toEqual(new Map<string, string>());
      expect(result.identifiers.size).toBe(0);
    });

    it('should handle patient with identifier that has no value', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        identifier: [
          {
            type: {
              text: 'MRN',
            },
          } as any,
        ],
      };

      const result = formatPatientData(patient);

      expect(result.identifiers.size).toBe(0);
    });

    it('should handle patient with identifier that has empty type text', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        identifier: [
          {
            type: {
              text: '',
            },
            value: '123456',
          },
        ],
      };

      const result = formatPatientData(patient);

      expect(result.identifiers.size).toBe(0);
    });

    it('should select official identifier over the first when use=official is present', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        identifier: [
          { type: { text: 'Extra' }, value: 'EXTRA-001' },
          { use: 'official', type: { text: 'Primary' }, value: 'BAH-002' },
          { type: { text: 'Secondary' }, value: 'SEC-003' },
        ],
      };

      const result = formatPatientData(patient);

      expect(result.identifier).toBe('BAH-002');
    });

    it('should fall back to first identifier when no official identifier exists', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        identifier: [
          { type: { text: 'First' }, value: 'FIRST-001' },
          { type: { text: 'Second' }, value: 'SEC-002' },
        ],
      };

      const result = formatPatientData(patient);

      expect(result.identifier).toBe('FIRST-001');
    });

    it('should concatenate multiple given names into givenName and fullName', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        name: [{ given: ['John', 'Michael'], family: 'Doe' }],
      };

      const result = formatPatientData(patient);

      expect(result.givenName).toBe('John Michael');
      expect(result.familyName).toBe('Doe');
      expect(result.fullName).toBe('John Michael Doe');
    });

    it('should return null age fields when birthDate is absent', () => {
      const patient: Patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
      };

      const result = formatPatientData(patient);

      expect(result.birthDate).toBeNull();
      expect(result.birthtime).toBeNull();
    });

    it('should extract birthtime from _birthDate extension and replace epoch date with actual birthDate', () => {
      const BIRTH_TIME_EXT_URL =
        'http://hl7.org/fhir/StructureDefinition/patient-birthTime';
      const patient = {
        resourceType: 'Patient',
        id: 'test-uuid',
        birthDate: '1990-01-01',
        _birthDate: {
          extension: [
            {
              url: BIRTH_TIME_EXT_URL,
              valueDateTime: '1970-01-01T08:30:00+05:30',
            },
          ],
        },
      } as unknown as Patient;

      const result = formatPatientData(patient);

      expect(result.birthtime).toBe('1990-01-01T08:30:00+05:30');
    });
  });

  describe('searchPatientsByAllIdentifiers', () => {
    it('sends the lucene request with exactly the all-identifiers parameter set and the trimmed term, and returns the rows', async () => {
      mockedGet.mockResolvedValueOnce({ pageOfResults: [{ uuid: 'P1' }] });

      const rows = await searchPatientsByAllIdentifiers({
        term: '  SpikeOne ',
        loginLocationUuid: 'L1',
      });

      expect(mockedGet).toHaveBeenCalledTimes(1);
      expect(mockedGet).toHaveBeenCalledWith(PATIENT_LUCENE_SEARCH_ENDPOINT, {
        params: {
          filterOnAllIdentifiers: true,
          q: 'SpikeOne',
          startIndex: 0,
          identifier: 'SpikeOne',
          loginLocationUuid: 'L1',
        },
      });
      expect(PATIENT_LUCENE_SEARCH_ENDPOINT).toBe(
        '/openmrs/ws/rest/v1/bahmni/search/patient/lucene',
      );
      expect(rows).toEqual([{ uuid: 'P1' }]);
    });

    it('sends the filter-out attribute pair only when both fields are set', async () => {
      mockedGet.mockResolvedValue({ pageOfResults: [] });

      await searchPatientsByAllIdentifiers({
        term: 'x',
        loginLocationUuid: 'L1',
        filterOut: { attrName: 'unknownPatient', attrValue: 'true' },
      });
      expect(mockedGet.mock.calls[0][1]?.params).toMatchObject({
        attributeToFilterOut: 'unknownPatient',
        attributeValueToFilterOut: 'true',
      });

      await searchPatientsByAllIdentifiers({
        term: 'x',
        loginLocationUuid: 'L1',
      });
      expect(mockedGet.mock.calls[1][1]?.params).not.toHaveProperty(
        'attributeToFilterOut',
      );
      expect(mockedGet.mock.calls[1][1]?.params).not.toHaveProperty(
        'attributeValueToFilterOut',
      );

      await searchPatientsByAllIdentifiers({
        term: 'x',
        loginLocationUuid: 'L1',
        filterOut: { attrName: '', attrValue: '' },
      });
      expect(mockedGet.mock.calls[2][1]?.params).not.toHaveProperty(
        'attributeToFilterOut',
      );
    });

    it.each([[{}], [null]])(
      'gives no rows for a response without a pageOfResults array (%j)',
      async (response) => {
        mockedGet.mockResolvedValueOnce(response);

        await expect(
          searchPatientsByAllIdentifiers({
            term: 'x',
            loginLocationUuid: 'L1',
          }),
        ).resolves.toEqual([]);
      },
    );
  });

  describe('searchPatientByCustomAttribute', () => {
    const mockSearchTerm = '1234567890';
    const mockLoginLocationUuid = 'b5da9afd-b29a-4cbf-91c9-ccf2aa5f799e';
    const mockSearchFields = ['phoneNumber'];
    const mockAllCustomFields = [
      {
        translationKey: 'PHONE_NUMBER',
        fields: ['phoneNumber', 'alternatePhoneNumber'],
        columnTranslationKeys: ['PHONE', 'ALT_PHONE'],
        type: 'person' as const,
      },
      {
        translationKey: 'EMAIL',
        fields: ['email'],
        columnTranslationKeys: ['EMAIL'],
        type: 'person' as const,
      },
    ];
    const t = (k: string) => k;

    const mockPatientSearchResponse = {
      totalCount: 1,
      pageOfResults: [
        {
          uuid: '3e991686-4cab-443e-a03d-ffa40756a965',
          birthDate: '16 Feb 1968',
          extraIdentifiers: null,
          personId: 13,
          deathDate: null,
          identifier: 'ABC200003',
          addressFieldValue: null,
          givenName: 'Jake',
          middleName: 'Charlie',
          familyName: 'Smith',
          gender: 'M',
          dateCreated: 1744775604000,
          activeVisitUuid: null,
          customAttribute:
            '{"phoneNumber" : "8645973159","alternatePhoneNumber" : "7548621593"}',
          patientProgramAttributeValue: null,
          hasBeenAdmitted: false,
          age: '57 years 1 months',
        },
      ],
    };

    beforeEach(() => {
      jest.clearAllMocks();
      mockGetUserLoginLocation.mockReturnValue({
        name: 'Emergency',
        uuid: mockLoginLocationUuid,
      });
    });

    it('searches by custom attributes using the correct URL', async () => {
      mockedGet.mockResolvedValueOnce(mockPatientSearchResponse);

      const result = await searchPatientByCustomAttribute(
        mockSearchTerm,
        'person',
        mockSearchFields,
        mockAllCustomFields,
        t,
      );

      expect(mockGetUserLoginLocation).toHaveBeenCalled();
      expect(mockedGet).toHaveBeenCalledWith(
        PATIENT_CUSTOM_ATTRIBUTE_SEARCH_URL(
          mockSearchTerm,
          'person',
          mockSearchFields,
          mockAllCustomFields,
          mockLoginLocationUuid,
        ),
      );
      expect(result).toEqual(mockPatientSearchResponse);
    });

    it('builds URL with separate search and result fields', async () => {
      mockedGet.mockResolvedValueOnce(mockPatientSearchResponse);
      const searchFields = ['phoneNumber'];
      const resultFields = [
        {
          translationKey: 'PHONE_NUMBER',
          fields: ['phoneNumber', 'alternatePhoneNumber'],
          columnTranslationKeys: ['PHONE', 'ALT_PHONE'],
          type: 'person' as const,
        },
        {
          translationKey: 'EMAIL',
          fields: ['email'],
          columnTranslationKeys: ['EMAIL'],
          type: 'person' as const,
        },
      ];

      await searchPatientByCustomAttribute(
        mockSearchTerm,
        'person',
        searchFields,
        resultFields,
        t,
      );

      const expectedUrl = PATIENT_CUSTOM_ATTRIBUTE_SEARCH_URL(
        mockSearchTerm,
        'person',
        searchFields,
        resultFields,
        mockLoginLocationUuid,
      );
      expect(mockedGet).toHaveBeenCalledWith(expectedUrl);
    });

    it('passes trimmed search term to URL builder', async () => {
      mockedGet.mockResolvedValueOnce(mockPatientSearchResponse);
      const searchTermWithSpaces = `  ${mockSearchTerm}  `;

      await searchPatientByCustomAttribute(
        searchTermWithSpaces,
        'person',
        mockSearchFields,
        mockAllCustomFields,
        t,
      );

      const expectedUrl = PATIENT_CUSTOM_ATTRIBUTE_SEARCH_URL(
        searchTermWithSpaces,
        'person',
        mockSearchFields,
        mockAllCustomFields,
        mockLoginLocationUuid,
      );
      expect(mockedGet).toHaveBeenCalledWith(expectedUrl);
    });
  });

  describe('getFormattedPatientById', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      jest.useFakeTimers().setSystemTime(new Date('2025-03-24'));
    });

    it('should fetch patient by UUID and return formatted data', async () => {
      const patientUUID = '12345678-1234-1234-1234-123456789abc';
      const mockPatient: Patient = {
        resourceType: 'Patient',
        id: patientUUID,
        name: [{ given: ['John'], family: 'Doe' }],
        gender: 'male',
        birthDate: '1990-01-01',
        address: [
          {
            line: ['123 Main St'],
            city: 'Boston',
            state: 'MA',
            postalCode: '02115',
          },
        ],
        identifier: [
          {
            type: {
              text: 'MRN',
            },
            value: '123456',
          },
        ],
        telecom: [
          {
            system: 'phone',
            value: '555-123-4567',
          },
        ],
      };
      mockedGet.mockResolvedValueOnce(mockPatient);

      const result = await getFormattedPatientById(patientUUID);

      expect(mockedGet).toHaveBeenCalledWith(PATIENT_RESOURCE_URL(patientUUID));
      expect(result).toEqual(
        expect.objectContaining({
          id: patientUUID,
          fullName: 'John Doe',
          gender: 'male',
          birthDate: '1990-01-01',
          formattedAddress: '123 Main St, Boston, MA 02115',
          formattedContact: 'phone: 555-123-4567',
          identifiers: new Map([['MRN', '123456']]),
        }),
      );
    });

    it('should propagate errors from getPatientById', async () => {
      const patientUUID = '12345678-1234-1234-1234-123456789abc';
      const mockError = new Error('Patient not found');
      mockedGet.mockRejectedValueOnce(mockError);

      await expect(getFormattedPatientById(patientUUID)).rejects.toThrow(
        'Patient not found',
      );
    });
  });

  describe('getPrimaryIdentifierType', () => {
    it('should return primary identifier type UUID', async () => {
      const mockSettings = [
        {
          property: PRIMARY_IDENTIFIER_TYPE_PROPERTY,
          value: 'uuid-123-456',
        },
        {
          property: 'other.property',
          value: 'other-value',
        },
      ];
      mockedGet.mockResolvedValueOnce(mockSettings);

      const result = await getPrimaryIdentifierType();

      expect(mockedGet).toHaveBeenCalledWith(APP_SETTINGS_URL('core'));
      expect(result).toBe('uuid-123-456');
    });

    it('should return null when primary identifier type not found', async () => {
      const mockSettings = [
        {
          property: 'other.property',
          value: 'other-value',
        },
      ];
      mockedGet.mockResolvedValueOnce(mockSettings);

      const result = await getPrimaryIdentifierType();

      expect(result).toBeNull();
    });

    it('should return null when settings array is empty', async () => {
      mockedGet.mockResolvedValueOnce([]);

      const result = await getPrimaryIdentifierType();

      expect(result).toBeNull();
    });
  });

  describe('getIdentifierData', () => {
    it('should return identifier data with prefixes and sources', async () => {
      const mockIdentifierTypes = [
        {
          uuid: 'primary-uuid',
          name: 'Primary ID',
          identifierSources: [
            {
              uuid: 'source-1',
              prefix: 'ABC',
            },
            {
              uuid: 'source-2',
              prefix: 'XYZ',
            },
          ],
        },
        {
          uuid: 'other-uuid',
          name: 'Other ID',
          identifierSources: [],
        },
      ];
      const mockSettings = [
        {
          property: PRIMARY_IDENTIFIER_TYPE_PROPERTY,
          value: 'primary-uuid',
        },
      ];

      mockedGet.mockResolvedValueOnce(mockIdentifierTypes);
      mockedGet.mockResolvedValueOnce(mockSettings);

      const result = await getIdentifierData();

      expect(mockedGet).toHaveBeenNthCalledWith(1, IDENTIFIER_TYPES_URL);
      expect(mockedGet).toHaveBeenNthCalledWith(2, APP_SETTINGS_URL('core'));
      expect(result).toEqual({
        prefixes: ['ABC', 'XYZ'],
        sourcesByPrefix: new Map([
          ['ABC', 'source-1'],
          ['XYZ', 'source-2'],
        ]),
        primaryIdentifierTypeUuid: 'primary-uuid',
        primaryIdentifierTypeName: 'Primary ID',
      });
    });

    it('should return empty data when no primary identifier type found', async () => {
      const mockIdentifierTypes: any[] = [];
      const mockSettings: any[] = [];

      mockedGet.mockResolvedValueOnce(mockIdentifierTypes);
      mockedGet.mockResolvedValueOnce(mockSettings);

      const result = await getIdentifierData();

      expect(result).toEqual({
        prefixes: [],
        sourcesByPrefix: new Map(),
        primaryIdentifierTypeUuid: null,
        primaryIdentifierTypeName: null,
      });
    });

    it('should return primary UUID but empty prefixes when identifier type not found', async () => {
      const mockIdentifierTypes = [
        {
          uuid: 'other-uuid',
          name: 'Other ID',
          identifierSources: [],
        },
      ];
      const mockSettings = [
        {
          property: PRIMARY_IDENTIFIER_TYPE_PROPERTY,
          value: 'primary-uuid',
        },
      ];

      mockedGet.mockResolvedValueOnce(mockIdentifierTypes);
      mockedGet.mockResolvedValueOnce(mockSettings);

      const result = await getIdentifierData();

      expect(result).toEqual({
        prefixes: [],
        sourcesByPrefix: new Map(),
        primaryIdentifierTypeUuid: 'primary-uuid',
        primaryIdentifierTypeName: null,
      });
    });

    it('should handle identifier sources without prefixes', async () => {
      const mockIdentifierTypes = [
        {
          uuid: 'primary-uuid',
          name: 'Primary ID',
          identifierSources: [
            {
              uuid: 'source-1',
            },
            {
              uuid: 'source-2',
              prefix: 'XYZ',
            },
          ],
        },
      ];
      const mockSettings = [
        {
          property: PRIMARY_IDENTIFIER_TYPE_PROPERTY,
          value: 'primary-uuid',
        },
      ];

      mockedGet.mockResolvedValueOnce(mockIdentifierTypes);
      mockedGet.mockResolvedValueOnce(mockSettings);

      const result = await getIdentifierData();

      expect(result).toEqual({
        prefixes: ['XYZ'],
        sourcesByPrefix: new Map([['XYZ', 'source-2']]),
        primaryIdentifierTypeUuid: 'primary-uuid',
        primaryIdentifierTypeName: 'Primary ID',
      });
    });

    it('should handle identifier sources without UUIDs', async () => {
      const mockIdentifierTypes = [
        {
          uuid: 'primary-uuid',
          name: 'Primary ID',
          identifierSources: [
            {
              prefix: 'ABC',
            },
          ],
        },
      ];
      const mockSettings = [
        {
          property: PRIMARY_IDENTIFIER_TYPE_PROPERTY,
          value: 'primary-uuid',
        },
      ];

      mockedGet.mockResolvedValueOnce(mockIdentifierTypes);
      mockedGet.mockResolvedValueOnce(mockSettings);

      const result = await getIdentifierData();

      expect(result).toEqual({
        prefixes: ['ABC'],
        sourcesByPrefix: new Map(),
        primaryIdentifierTypeUuid: 'primary-uuid',
        primaryIdentifierTypeName: 'Primary ID',
      });
    });
  });

  describe('createPatient', () => {
    it('should create a patient with valid data', async () => {
      const mockPatientData = {
        patient: {
          person: {
            names: [
              {
                givenName: 'John',
                familyName: 'Doe',
              },
            ],
            gender: 'M',
            birthdate: '1990-01-01',
            addresses: [
              {
                address1: '123 Main St',
                cityVillage: 'Boston',
                stateProvince: 'MA',
                postalCode: '02115',
              },
            ],
            attributes: [],
          },
          identifiers: [
            {
              identifier: 'ABC123',
              identifierType: 'uuid-123',
              preferred: true,
            },
          ],
        },
      };
      const mockResponse = {
        patient: {
          uuid: 'new-patient-uuid',
          person: mockPatientData.patient.person,
          identifiers: mockPatientData.patient.identifiers,
        },
      };
      mockedPost.mockResolvedValueOnce(mockResponse);

      const result = await createPatient(mockPatientData);

      expect(mockedPost).toHaveBeenCalledWith(
        CREATE_PATIENT_URL,
        mockPatientData,
      );
      expect(result).toEqual(mockResponse);
    });

    it('should propagate API errors', async () => {
      const mockPatientData = {
        patient: {
          person: {
            names: [],
            gender: 'M',
            birthdate: '1990-01-01',
          },
          identifiers: [],
        },
      };
      const mockError = new Error('Invalid patient data');
      mockedPost.mockRejectedValueOnce(mockError);

      await expect(createPatient(mockPatientData)).rejects.toThrow(
        'Invalid patient data',
      );
    });
  });

  describe('getGenders', () => {
    it('should return object of gender codes to display names', async () => {
      const mockGenders = {
        M: 'Male',
        F: 'Female',
        O: 'Other',
      };
      mockedGet.mockResolvedValueOnce([
        { property: 'mrs.genders', value: JSON.stringify(mockGenders) },
      ]);

      const result = await getGenders();

      expect(mockedGet).toHaveBeenCalledWith(APP_SETTINGS_URL('commons'));
      expect(result).toEqual({ M: 'Male', F: 'Female', O: 'Other' });
    });

    it('should return empty object when no genders configured', async () => {
      mockedGet.mockResolvedValueOnce([]);

      const result = await getGenders();

      expect(result).toEqual({});
    });

    it('should propagate API errors', async () => {
      const mockError = new Error('Failed to fetch genders');
      mockedGet.mockRejectedValueOnce(mockError);

      await expect(getGenders()).rejects.toThrow('Failed to fetch genders');
    });
  });

  describe('parseTelecomAttributeTypeMap', () => {
    it('should parse full entries with system, use and rank', () => {
      const result = parseTelecomAttributeTypeMap(
        'uuid-1:PHONE:MOBILE:1;uuid-2:EMAIL',
      );
      expect(result).toEqual([
        {
          attributeTypeUuid: 'uuid-1',
          system: 'phone',
          use: 'mobile',
          rank: 1,
        },
        {
          attributeTypeUuid: 'uuid-2',
          system: 'email',
          use: undefined,
          rank: undefined,
        },
      ]);
    });

    it('should skip malformed entries', () => {
      expect(parseTelecomAttributeTypeMap(':PHONE;uuid-1:')).toEqual([]);
    });

    it('should return an empty array for null/empty input', () => {
      expect(parseTelecomAttributeTypeMap(null)).toEqual([]);
      expect(parseTelecomAttributeTypeMap('')).toEqual([]);
    });
  });

  describe('getTelecomAttributeTypeMap', () => {
    it('should fetch and parse the global property', async () => {
      mockedGet.mockResolvedValueOnce([
        {
          property: TELECOM_ATTRIBUTE_TYPE_MAP_PROPERTY,
          value: 'uuid-1:PHONE:MOBILE:1;uuid-2:EMAIL',
        },
      ]);

      const result = await getTelecomAttributeTypeMap();

      expect(mockedGet).toHaveBeenCalledWith(APP_SETTINGS_URL('core'));
      expect(result).toEqual([
        {
          attributeTypeUuid: 'uuid-1',
          system: 'phone',
          use: 'mobile',
          rank: 1,
        },
        {
          attributeTypeUuid: 'uuid-2',
          system: 'email',
          use: undefined,
          rank: undefined,
        },
      ]);
    });

    it('should return an empty array when the property is unset', async () => {
      mockedGet.mockResolvedValueOnce([]);

      const result = await getTelecomAttributeTypeMap();

      expect(result).toEqual([]);
    });
  });

  describe('getAddressHierarchyEntries', () => {
    it('should fetch address hierarchy entries', async () => {
      const mockEntries = [
        {
          name: 'Boston',
          parent: 'Massachusetts',
          uuid: 'boston-uuid',
        },
        {
          name: 'Cambridge',
          parent: 'Massachusetts',
          uuid: 'cambridge-uuid',
        },
      ];
      mockedGet.mockResolvedValueOnce(mockEntries);

      const result = await getAddressHierarchyEntries('cityVillage', 'Bos', 20);

      expect(mockedGet).toHaveBeenCalledWith(
        ADDRESS_HIERARCHY_URL('cityVillage', 'Bos', 20),
      );
      expect(result).toEqual(mockEntries);
    });

    it('should return empty array when search string is too short', async () => {
      const result = await getAddressHierarchyEntries('cityVillage', 'B', 20);

      expect(mockedGet).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });

    it('should return empty array when search string is empty', async () => {
      const result = await getAddressHierarchyEntries('cityVillage', '', 20);

      expect(mockedGet).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });

    it('should use default limit when not provided', async () => {
      const mockEntries: any[] = [];
      mockedGet.mockResolvedValueOnce(mockEntries);

      await getAddressHierarchyEntries('cityVillage', 'Boston');

      expect(mockedGet).toHaveBeenCalledWith(
        ADDRESS_HIERARCHY_URL('cityVillage', 'Boston', 20),
      );
    });

    it('should throw error with message when API call fails', async () => {
      const mockError = new Error('Network error');
      mockedGet.mockRejectedValueOnce(mockError);

      await expect(
        getAddressHierarchyEntries('cityVillage', 'Boston', 20),
      ).rejects.toThrow(
        'Failed to fetch address hierarchy for field "cityVillage": Network error',
      );
    });

    it('should handle non-Error exceptions', async () => {
      mockedGet.mockRejectedValueOnce('String error');

      await expect(
        getAddressHierarchyEntries('cityVillage', 'Boston', 20),
      ).rejects.toThrow(
        'Failed to fetch address hierarchy for field "cityVillage": Unknown error',
      );
    });

    it('should handle minimum search length boundary', async () => {
      const mockEntries: any[] = [];
      mockedGet.mockResolvedValueOnce(mockEntries);

      const result = await getAddressHierarchyEntries('cityVillage', 'Bo', 20);

      expect(mockedGet).toHaveBeenCalledWith(
        ADDRESS_HIERARCHY_URL('cityVillage', 'Bo', 20),
      );
      expect(result).toEqual([]);
    });
  });

  describe('getPatientProfile', () => {
    it('should fetch patient profile correctly', async () => {
      const patientUuid = 'c22a5000-3f10-11e4-adec-0800271c1b75';
      const mockProfile = {
        patient: {
          uuid: patientUuid,
          person: {
            names: [{ givenName: 'John', familyName: 'Doe' }],
          },
        },
      };
      mockedGet.mockResolvedValueOnce(mockProfile);

      const result = await getPatientProfile(patientUuid);

      expect(mockedGet).toHaveBeenCalledWith(
        expect.stringContaining(`/patientprofile/${patientUuid}?v=full`),
      );
      expect(result).toEqual(mockProfile);
    });
  });

  describe('fetchPatientPhotoFromUrl', () => {
    const PHOTO_URL = '/openmrs/ws/fhir2/R4/Patient/test-uuid/$photo';

    it('calls get with the photo URL and blob responseType', async () => {
      const mockBlob = new Blob(['image-data'], { type: 'image/jpeg' });
      mockedGet.mockResolvedValueOnce(mockBlob as any);
      mockedBlobToDataUrl.mockResolvedValueOnce('data:image/jpeg;base64,abc');

      await fetchPatientPhotoFromUrl(PHOTO_URL);

      expect(mockedGet).toHaveBeenCalledWith(PHOTO_URL, {
        responseType: 'blob',
      });
    });

    it('returns the data URL from blobToDataUrl', async () => {
      const mockBlob = new Blob(['image-data'], { type: 'image/jpeg' });
      const mockDataUrl = 'data:image/jpeg;base64,abc123';
      mockedGet.mockResolvedValueOnce(mockBlob as any);
      mockedBlobToDataUrl.mockResolvedValueOnce(mockDataUrl);

      const result = await fetchPatientPhotoFromUrl(PHOTO_URL);

      expect(result).toBe(mockDataUrl);
    });

    it('propagates errors from the API', async () => {
      mockedGet.mockRejectedValueOnce(new Error('Network error'));

      await expect(fetchPatientPhotoFromUrl(PHOTO_URL)).rejects.toThrow(
        'Network error',
      );
    });
  });

  describe('getRelatedPersonsByPatient', () => {
    const PATIENT_UUID = 'patient-uuid-123';

    it('calls GET with the correct patient-scoped URL', async () => {
      const mockBundle = { resourceType: 'Bundle', entry: [] };
      mockedGet.mockResolvedValueOnce(mockBundle as any);

      await getRelatedPersonsByPatient(PATIENT_UUID);

      expect(mockedGet).toHaveBeenCalledWith(
        RELATED_PERSONS_BY_PATIENT_URL(PATIENT_UUID),
      );
    });

    it('returns the bundle from the API', async () => {
      const mockBundle = {
        resourceType: 'Bundle',
        entry: [{ resource: { resourceType: 'RelatedPerson', id: 'rp-1' } }],
      };
      mockedGet.mockResolvedValueOnce(mockBundle as any);

      const result = await getRelatedPersonsByPatient(PATIENT_UUID);

      expect(result).toEqual(mockBundle);
    });
  });

  describe('createRelatedPerson', () => {
    const mockPayload = {
      resourceType: 'RelatedPerson' as const,
      patient: { reference: 'Patient/patient-uuid-123' },
    };

    it('calls POST to the RelatedPerson URL with the payload', async () => {
      const mockResponse = { ...mockPayload, id: 'rp-uuid-456' };
      mockedPost.mockResolvedValueOnce(mockResponse as any);

      await createRelatedPerson(mockPayload);

      expect(mockedPost).toHaveBeenCalledWith(RELATED_PERSON_URL, mockPayload);
    });

    it('returns the created RelatedPerson from the API', async () => {
      const mockResponse = { ...mockPayload, id: 'rp-uuid-456' };
      mockedPost.mockResolvedValueOnce(mockResponse as any);

      const result = await createRelatedPerson(mockPayload);

      expect(result).toEqual(mockResponse);
    });
  });

  describe('matchFhirPatient', () => {
    const patient: Patient = {
      resourceType: 'Patient',
      name: [{ family: 'Doe', given: ['John'] }],
    };

    it('posts the patient wrapped in a Parameters resource to $match and returns the bundle', async () => {
      const bundle = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [{ resource: { resourceType: 'Patient', id: 'p-1' } }],
      };
      mockedPost.mockResolvedValueOnce(bundle as any);

      const result = await matchFhirPatient(patient);

      expect(mockedPost).toHaveBeenCalledWith(FHIR_PATIENT_MATCH_URL, {
        resourceType: 'Parameters',
        parameter: [{ name: 'resource', resource: patient }],
      });
      expect(result).toEqual(bundle);
    });
  });

  describe('recordNonDuplicates', () => {
    it('posts one targetPatientId per target plus the reason to $record-non-duplicate with FHIR JSON headers', async () => {
      const response = { resourceType: 'OperationOutcome' };
      mockedPost.mockResolvedValueOnce(response as any);

      const result = await recordNonDuplicates(
        'current-uuid',
        ['dup-1', 'dup-2'],
        'Different applicants',
      );

      expect(mockedPost).toHaveBeenCalledWith(
        FHIR_PATIENT_RECORD_NON_DUPLICATE_URL('current-uuid'),
        {
          resourceType: 'Parameters',
          parameter: [
            { name: 'targetPatientId', valueId: 'dup-1' },
            { name: 'targetPatientId', valueId: 'dup-2' },
            { name: 'reason', valueString: 'Different applicants' },
          ],
        },
        {
          headers: {
            'Content-Type': 'application/fhir+json',
            Accept: 'application/fhir+json',
          },
        },
      );
      expect(result).toEqual(response);
    });

    it('sends only the targetPatientId parameters when reason is not provided', async () => {
      mockedPost.mockResolvedValueOnce({} as any);

      await recordNonDuplicates('current-uuid', ['dup-1', 'dup-2']);

      const body = mockedPost.mock.calls[0][1] as {
        parameter: { name: string }[];
      };
      expect(body.parameter).toEqual([
        { name: 'targetPatientId', valueId: 'dup-1' },
        { name: 'targetPatientId', valueId: 'dup-2' },
      ]);
    });
  });

  describe('deleteRelatedPerson', () => {
    const RELATED_PERSON_UUID = 'rp-uuid-789';

    it('calls DELETE on the correct RelatedPerson URL', async () => {
      mockedDel.mockResolvedValueOnce(undefined as any);

      await deleteRelatedPerson(RELATED_PERSON_UUID);

      expect(mockedDel).toHaveBeenCalledWith(
        RELATED_PERSON_BY_ID_URL(RELATED_PERSON_UUID),
      );
    });
  });
});
