import { Bundle, DocumentReference } from 'fhir/r4';
import { del, get } from '../../api';
import { OPENMRS_REST_V1 } from '../../constants/app';
import { DOCUMENT_UPLOAD_MAX_SIZE_URL } from '../constants';
import {
  deleteDocumentReference,
  getDocumentReferences,
  getFormattedDocumentReferences,
  getDocumentReferencePage,
  getDocumentTypes,
  getDocumentTypesByConceptUuid,
  getDocumentUploadMaxSizeMb,
} from '../documentReferenceService';

jest.mock('../../api');

const mockedGet = get as jest.MockedFunction<typeof get>;
const mockedDel = del as jest.MockedFunction<typeof del>;

const PATIENT_UUID = 'test-patient-uuid';
const BASE_URL = `/openmrs/ws/fhir2/R4/DocumentReference?patient=${PATIENT_UUID}&_sort=-_lastUpdated&_count=100&_getpagesoffset=0`;
const PAGE_BASE_URL = `/openmrs/ws/fhir2/R4/DocumentReference?patient=${PATIENT_UUID}&_sort=-_lastUpdated&_count=10&_getpagesoffset=0`;

const mockDocumentReference: DocumentReference = {
  resourceType: 'DocumentReference',
  id: 'doc-1',
  status: 'current',
  masterIdentifier: { value: 'Prescription_2024' },
  content: [
    {
      attachment: {
        contentType: 'application/pdf',
        url: '100/doc-uuid__prescription.pdf',
      },
    },
  ],
};

const mockBundle: Bundle<DocumentReference> = {
  resourceType: 'Bundle',
  type: 'searchset',
  entry: [{ resource: mockDocumentReference }],
};

const mockMultiContentDoc: DocumentReference = {
  resourceType: 'DocumentReference',
  id: 'doc-multi',
  status: 'current',
  masterIdentifier: { value: 'MultiPage_2024' },
  content: [
    {
      attachment: {
        contentType: 'application/pdf',
        url: '100/page1.pdf',
      },
    },
    {
      attachment: {
        contentType: 'application/pdf',
        url: '100/page2.pdf',
      },
    },
  ],
};

const mockMultiBundle: Bundle<DocumentReference> = {
  resourceType: 'Bundle',
  type: 'searchset',
  entry: [{ resource: mockMultiContentDoc }],
};

describe('documentReferenceService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getDocumentReferences', () => {
    it('fetches documents with correct URL for a given patient', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      await getDocumentReferences(PATIENT_UUID);

      expect(mockedGet).toHaveBeenCalledWith(BASE_URL);
    });

    it('returns the FHIR bundle from the API', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      const result = await getDocumentReferences(PATIENT_UUID);

      expect(result).toEqual(mockBundle);
    });

    it('appends encounter filter when encounterUuids are provided', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);
      const encounterUuids = ['enc-uuid-1', 'enc-uuid-2'];

      await getDocumentReferences(PATIENT_UUID, encounterUuids);

      expect(mockedGet).toHaveBeenCalledWith(
        `${BASE_URL}&encounter=enc-uuid-1%2Cenc-uuid-2`,
      );
    });

    it('appends single encounter filter correctly', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      await getDocumentReferences(PATIENT_UUID, ['enc-uuid-1']);

      expect(mockedGet).toHaveBeenCalledWith(
        `${BASE_URL}&encounter=enc-uuid-1`,
      );
    });

    it('does not append encounter filter when encounterUuids is empty array', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      await getDocumentReferences(PATIENT_UUID, []);

      expect(mockedGet).toHaveBeenCalledWith(BASE_URL);
    });

    it('does not append encounter filter when encounterUuids is undefined', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      await getDocumentReferences(PATIENT_UUID, undefined);

      expect(mockedGet).toHaveBeenCalledWith(BASE_URL);
    });

    it('throws error when API call fails', async () => {
      const errorMessage = 'Network error';
      mockedGet.mockRejectedValueOnce(new Error(errorMessage));

      await expect(getDocumentReferences(PATIENT_UUID)).rejects.toThrow(
        errorMessage,
      );
    });

    it('returns bundle with empty entry when no documents exist', async () => {
      const emptyBundle: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [],
      };
      mockedGet.mockResolvedValueOnce(emptyBundle);

      const result = await getDocumentReferences(PATIENT_UUID);

      expect(result.entry).toHaveLength(0);
    });
  });

  describe('getFormattedDocumentReferences', () => {
    it('transforms FHIR DocumentReference bundle entries to view models', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(
        expect.objectContaining({
          id: 'doc-1',
          documentIdentifier: 'Prescription_2024',
          contentType: 'application/pdf',
          documentUrl: '100/doc-uuid__prescription.pdf',
        }),
      );
    });

    it('maps content entries to attachments array', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result[0].attachments).toEqual([
        {
          url: '100/doc-uuid__prescription.pdf',
          contentType: 'application/pdf',
        },
      ]);
    });

    it('maps multiple content entries to attachments array', async () => {
      mockedGet.mockResolvedValueOnce(mockMultiBundle);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result[0].attachments).toHaveLength(2);
      expect(result[0].attachments[0]).toEqual({
        url: '100/page1.pdf',
        contentType: 'application/pdf',
      });
      expect(result[0].attachments[1]).toEqual({
        url: '100/page2.pdf',
        contentType: 'application/pdf',
      });
    });

    it('populates backward-compat documentUrl from first attachment', async () => {
      mockedGet.mockResolvedValueOnce(mockMultiBundle);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      // documentUrl (backward compat) should be first attachment's url
      expect(result[0].documentUrl).toBe('100/page1.pdf');
      expect(result[0].contentType).toBe('application/pdf');
    });

    it('returns empty attachments array when content is absent', async () => {
      const docWithNoContent: DocumentReference = {
        resourceType: 'DocumentReference',
        id: 'doc-no-content',
        status: 'current',
        masterIdentifier: { value: 'NoContent_2024' },
        content: [],
      };
      const bundle: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [{ resource: docWithNoContent }],
      };
      mockedGet.mockResolvedValueOnce(bundle);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result[0].attachments).toEqual([]);
      expect(result[0].documentUrl).toBe('');
    });

    it('uses category coding display when type coding is absent', async () => {
      const docWithCategory: DocumentReference = {
        resourceType: 'DocumentReference',
        id: 'doc-cat',
        status: 'current',
        masterIdentifier: { value: 'CatDoc' },
        date: '2024-01-15T10:30:00Z',
        category: [
          {
            coding: [{ display: 'Radiology' }],
          },
        ],
        content: [
          {
            attachment: { contentType: 'image/jpeg', url: '/xray.jpg' },
          },
        ],
      };
      const bundleWithCategory: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [{ resource: docWithCategory }],
      };
      mockedGet.mockResolvedValueOnce(bundleWithCategory);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result[0].documentType).toBe('Radiology');
    });

    it('handles missing optional fields gracefully', async () => {
      const docWithMissingFields: DocumentReference = {
        resourceType: 'DocumentReference',
        id: 'doc-3',
        status: 'current',
        masterIdentifier: { value: 'Document_3' },
        date: '2024-01-15T10:30:00Z',
        content: [
          {
            attachment: {
              contentType: 'application/pdf',
              url: '/path/to/document.pdf',
            },
          },
        ],
      };
      const bundleWithMissingFields: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [{ resource: docWithMissingFields }],
      };
      mockedGet.mockResolvedValueOnce(bundleWithMissingFields);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result[0]).toEqual(
        expect.objectContaining({
          id: 'doc-3',
          documentIdentifier: 'Document_3',
          documentType: undefined,
          uploadedBy: undefined,
        }),
      );
    });

    it('filters out non-DocumentReference resources', async () => {
      const mixedBundle: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [
          { resource: mockDocumentReference },
          { resource: { resourceType: 'Observation', id: 'obs-1' } as any },
        ],
      };
      mockedGet.mockResolvedValueOnce(mixedBundle);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result).toHaveLength(1);
      expect(result[0].documentIdentifier).toBe('Prescription_2024');
    });

    it('uses empty string for documentUrl when attachment url is absent', async () => {
      const docWithoutUrl: DocumentReference = {
        resourceType: 'DocumentReference',
        id: 'doc-no-url',
        status: 'current',
        masterIdentifier: { value: 'NoUrl' },
        date: '2024-01-15T10:30:00Z',
        content: [
          {
            attachment: { contentType: 'application/pdf' },
          },
        ],
      };
      const bundleWithoutUrl: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [{ resource: docWithoutUrl }],
      };
      mockedGet.mockResolvedValueOnce(bundleWithoutUrl);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result[0].documentUrl).toBe('');
      expect(result[0].attachments[0].url).toBe('');
    });

    it('handles empty bundle entries', async () => {
      const emptyBundle: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [],
      };
      mockedGet.mockResolvedValueOnce(emptyBundle);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result).toEqual([]);
    });

    it('filters out entries without resources', async () => {
      const bundleWithNullResource: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [
          { resource: mockDocumentReference },
          { resource: undefined } as any,
        ],
      };
      mockedGet.mockResolvedValueOnce(bundleWithNullResource);

      const result = await getFormattedDocumentReferences(PATIENT_UUID);

      expect(result).toHaveLength(1);
    });

    it('appends encounter filter when encounterUuids are provided', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);
      const encounterUuids = ['enc-uuid-1', 'enc-uuid-2'];

      await getFormattedDocumentReferences(PATIENT_UUID, encounterUuids);

      expect(mockedGet).toHaveBeenCalledWith(
        `${BASE_URL}&encounter=enc-uuid-1%2Cenc-uuid-2`,
      );
    });
  });

  describe('getDocumentReferencePage', () => {
    it('fetches page 1 with default count and offset 0', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      await getDocumentReferencePage(PATIENT_UUID);

      expect(mockedGet).toHaveBeenCalledWith(PAGE_BASE_URL);
    });

    it('fetches page 1 with custom count and offset 0', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      await getDocumentReferencePage(PATIENT_UUID, undefined, 25);

      const expectedUrl = `/openmrs/ws/fhir2/R4/DocumentReference?patient=${PATIENT_UUID}&_sort=-_lastUpdated&_count=25&_getpagesoffset=0`;
      expect(mockedGet).toHaveBeenCalledWith(expectedUrl);
    });

    it('computes correct offset for page 2 (_getpagesoffset = count)', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      await getDocumentReferencePage(PATIENT_UUID, undefined, 10, 2);

      const expectedUrl = `/openmrs/ws/fhir2/R4/DocumentReference?patient=${PATIENT_UUID}&_sort=-_lastUpdated&_count=10&_getpagesoffset=10`;
      expect(mockedGet).toHaveBeenCalledWith(expectedUrl);
    });

    it('jumps directly to page 5 without traversing previous pages', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);

      await getDocumentReferencePage(PATIENT_UUID, undefined, 2, 5);

      // offset = (5 - 1) * 2 = 8
      const expectedUrl = `/openmrs/ws/fhir2/R4/DocumentReference?patient=${PATIENT_UUID}&_sort=-_lastUpdated&_count=2&_getpagesoffset=8`;
      expect(mockedGet).toHaveBeenCalledWith(expectedUrl);
    });

    it('returns documents array and total from bundle', async () => {
      const bundleWithTotal: Bundle<DocumentReference> = {
        ...mockBundle,
        total: 42,
      };
      mockedGet.mockResolvedValueOnce(bundleWithTotal);

      const result = await getDocumentReferencePage(PATIENT_UUID);

      expect(result.total).toBe(42);
      expect(result.documents).toHaveLength(1);
      expect(result.documents[0]).toEqual(
        expect.objectContaining({
          id: 'doc-1',
          documentIdentifier: 'Prescription_2024',
        }),
      );
    });

    it('falls back to entries length when bundle total is absent', async () => {
      const bundleNoTotal: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [{ resource: mockDocumentReference }],
      };
      mockedGet.mockResolvedValueOnce(bundleNoTotal);

      const result = await getDocumentReferencePage(PATIENT_UUID);

      expect(result.total).toBe(1);
    });

    it('appends encounter filter when encounterUuids are provided', async () => {
      mockedGet.mockResolvedValueOnce(mockBundle);
      const encounterUuids = ['enc-uuid-1', 'enc-uuid-2'];

      await getDocumentReferencePage(PATIENT_UUID, encounterUuids);

      expect(mockedGet).toHaveBeenCalledWith(
        `${PAGE_BASE_URL}&encounter=enc-uuid-1%2Cenc-uuid-2`,
      );
    });

    it('returns empty documents array for empty bundle', async () => {
      const emptyBundle: Bundle<DocumentReference> = {
        resourceType: 'Bundle',
        type: 'searchset',
        total: 0,
        entry: [],
      };
      mockedGet.mockResolvedValueOnce(emptyBundle);

      const result = await getDocumentReferencePage(PATIENT_UUID);

      expect(result.documents).toEqual([]);
      expect(result.total).toBe(0);
    });
  });

  describe('getDocumentTypesByConceptUuid', () => {
    it('maps the setMembers of the concept with the given uuid', async () => {
      mockedGet.mockResolvedValueOnce({
        uuid: 'set-uuid',
        setMembers: [
          { uuid: 'type-1', display: 'Consent form' },
          { uuid: 'type-2' },
        ],
      });

      const result = await getDocumentTypesByConceptUuid('set-uuid');

      expect(mockedGet).toHaveBeenCalledWith(
        `${OPENMRS_REST_V1}/concept/set-uuid?v=custom%3A(setMembers%3A(uuid%2Cdisplay))`,
      );
      expect(result).toEqual([
        { id: 'type-1', label: 'Consent form' },
        { id: 'type-2', label: '' },
      ]);
    });

    it('returns an empty list when the concept has no setMembers', async () => {
      mockedGet.mockResolvedValueOnce({ uuid: 'set-uuid' });

      expect(await getDocumentTypesByConceptUuid('set-uuid')).toEqual([]);
    });
  });

  describe('getDocumentTypes', () => {
    // Shape of the OpenMRS concept setMembers response.
    const conceptName = 'Patient Document Type';
    const customView = 'custom:(setMembers:(uuid,display))';
    const conceptResponse = {
      results: [
        {
          uuid: '3f9b5c1e-2b4a-4c6d-9e8f-0a1b2c3d4e5f',
          setMembers: [
            {
              uuid: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
              display: 'Prescription',
            },
            {
              uuid: 'b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e',
              display: 'Radiology Report',
            },
          ],
        },
      ],
    };

    it('maps concept setMembers to {id,label} document type options', async () => {
      mockedGet.mockResolvedValueOnce(conceptResponse);

      const conceptName = 'Patient Document';
      const result = await getDocumentTypes(conceptName);

      expect(mockedGet).toHaveBeenCalledWith(
        `${OPENMRS_REST_V1}/concept?s=byFullySpecifiedName&name=Patient%20Document&v=custom%3A(setMembers%3A(uuid%2Cdisplay))`,
      );
      expect(result).toEqual([
        { id: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', label: 'Prescription' },
        {
          id: 'b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e',
          label: 'Radiology Report',
        },
      ]);
    });

    it('returns an empty list when the concept has no setMembers', async () => {
      mockedGet.mockResolvedValueOnce({
        results: [{ uuid: '3f9b5c1e-2b4a-4c6d-9e8f-0a1b2c3d4e5f' }],
      });

      const result = await getDocumentTypes(conceptName);

      expect(result).toEqual([]);
    });

    it('returns an empty list when the concept is not found', async () => {
      mockedGet.mockResolvedValueOnce({ results: [] });

      const result = await getDocumentTypes(conceptName);

      expect(result).toEqual([]);
    });

    it('falls back to an empty label when a set member has no name', async () => {
      mockedGet.mockResolvedValueOnce({
        results: [
          {
            uuid: '3f9b5c1e-2b4a-4c6d-9e8f-0a1b2c3d4e5f',
            setMembers: [{ uuid: 'c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f' }],
          },
        ],
      });

      const result = await getDocumentTypes(conceptName);

      expect(result).toEqual([
        { id: 'c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f', label: '' },
      ]);
    });
  });

  describe('getDocumentUploadMaxSizeMb', () => {
    it('returns the configured size from the system setting', async () => {
      mockedGet.mockResolvedValueOnce({
        results: [
          { property: 'bahmni.documentUpload.maxFileSizeInMB', value: '5' },
        ],
      });

      const result = await getDocumentUploadMaxSizeMb();

      expect(mockedGet).toHaveBeenCalledWith(DOCUMENT_UPLOAD_MAX_SIZE_URL);
      expect(result).toBe(5);
    });

    it('returns undefined when the setting is not configured', async () => {
      mockedGet.mockResolvedValueOnce({ results: [] });

      expect(await getDocumentUploadMaxSizeMb()).toBeUndefined();
    });

    it('returns undefined when the value is not a positive number', async () => {
      mockedGet.mockResolvedValueOnce({ results: [{ value: 'abc' }] });

      expect(await getDocumentUploadMaxSizeMb()).toBeUndefined();
    });
  });

  describe('deleteDocumentReference', () => {
    it('calls DELETE on the DocumentReference resource', async () => {
      mockedDel.mockResolvedValueOnce(undefined);

      await deleteDocumentReference('doc-1');

      expect(mockedDel).toHaveBeenCalledWith(
        '/openmrs/ws/fhir2/R4/DocumentReference/doc-1',
      );
    });

    it('url-encodes the id', async () => {
      mockedDel.mockResolvedValueOnce(undefined);

      await deleteDocumentReference('a/b c');

      expect(mockedDel).toHaveBeenCalledWith(
        '/openmrs/ws/fhir2/R4/DocumentReference/a%2Fb%20c',
      );
    });

    it('rejects when the request fails', async () => {
      mockedDel.mockRejectedValueOnce(new Error('Forbidden'));

      await expect(deleteDocumentReference('doc-1')).rejects.toThrow(
        'Forbidden',
      );
    });
  });
});
