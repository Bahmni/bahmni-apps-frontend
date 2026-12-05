import {
  createMockRadiologyInvestigation,
  mockRadiologyInvestigationsForFiltering,
  mockRadiologyChainReplacement,
  createMockServiceRequestBundle,
  createMockServiceRequest,
  createMockImagingStudy,
  createMockBundleWithServiceRequestAndImagingStudy,
  mockImagingStudies,
  mockImagingStudiesWithoutAvailable,
} from '../__mocks__/mocks';
import {
  PRIORITY_ORDER,
  getRadiologyPriority,
  sortRadiologyInvestigationsByPriority,
  filterRadiologyInvestionsReplacementEntries,
  toCancellationDetails,
  createRadiologyInvestigationViewModels,
  getAvailableImagingStudies,
  groupInvestigationsByPrimaryOrder,
} from '../utils';

describe('radiologyInvestigation utilities', () => {
  describe('PRIORITY_ORDER', () => {
    it('should define correct priority order', () => {
      expect(PRIORITY_ORDER).toEqual(['stat', 'routine']);
    });
  });

  describe('getRadiologyPriority', () => {
    it('should return correct priority index for known priorities', () => {
      expect(getRadiologyPriority('stat')).toBe(0);
      expect(getRadiologyPriority('routine')).toBe(1);
    });

    it('should return 999 for unknown priority', () => {
      expect(getRadiologyPriority('unknown')).toBe(999);
      expect(getRadiologyPriority('')).toBe(999);
    });

    it('should handle case insensitive matching', () => {
      expect(getRadiologyPriority('STAT')).toBe(0);
      expect(getRadiologyPriority('Routine')).toBe(1);
    });
  });

  describe('sortRadiologyInvestigationsByPriority', () => {
    it('should sort investigations by priority', () => {
      const investigations = [
        createMockRadiologyInvestigation('2', 'Routine X-Ray', 'routine'),
        createMockRadiologyInvestigation('1', 'Stat CT Scan', 'stat'),
        createMockRadiologyInvestigation('3', 'Unknown MRI', 'unknown'),
      ];

      const sorted = sortRadiologyInvestigationsByPriority(investigations);

      expect(sorted[0].priority).toBe('stat');
      expect(sorted[1].priority).toBe('routine');
      expect(sorted[2].priority).toBe('unknown');
    });

    it('should handle empty array', () => {
      const sorted = sortRadiologyInvestigationsByPriority([]);
      expect(sorted).toEqual([]);
    });

    it('should not mutate original array', () => {
      const investigations = [
        createMockRadiologyInvestigation('2', 'Routine', 'routine'),
        createMockRadiologyInvestigation('1', 'Stat', 'stat'),
      ];
      const originalOrder = [...investigations];

      sortRadiologyInvestigationsByPriority(investigations);

      expect(investigations).toEqual(originalOrder);
    });
  });

  describe('filterRadiologyInvestionsReplacementEntries', () => {
    it('should drop the cancellation record and keep the cancelled order', () => {
      const filtered = filterRadiologyInvestionsReplacementEntries(
        mockRadiologyInvestigationsForFiltering,
      );

      expect(filtered.map((investigation) => investigation.id)).toEqual([
        '271f2b4f-a239-418b-ba9e-f23014093df3',
        '9c847638-295b-4e3e-933d-47d5cad34faf',
      ]);
    });

    it('should handle investigations without any replacements', () => {
      const investigations = [
        createMockRadiologyInvestigation('1', 'X-Ray', 'routine'),
        createMockRadiologyInvestigation('2', 'CT Scan', 'stat'),
      ];

      const filtered =
        filterRadiologyInvestionsReplacementEntries(investigations);

      expect(filtered).toEqual(investigations);
    });

    it('should handle empty array', () => {
      const filtered = filterRadiologyInvestionsReplacementEntries([]);
      expect(filtered).toEqual([]);
    });

    it('should drop every entry that replaces another in a chain', () => {
      const filtered = filterRadiologyInvestionsReplacementEntries(
        mockRadiologyChainReplacement,
      );

      expect(filtered.map((investigation) => investigation.id)).toEqual([
        'chain-1',
        'standalone',
      ]);
    });
  });

  describe('createRadiologyInvestigationViewModels', () => {
    it('should transform FHIR ServiceRequest to view model', () => {
      const serviceRequest = createMockServiceRequest();
      const bundle = createMockServiceRequestBundle(serviceRequest);

      const result = createRadiologyInvestigationViewModels(bundle);

      expect(result).toEqual([
        {
          id: 'order-1',
          testName: 'Chest X-Ray',
          priority: 'stat',
          orderedBy: 'Dr. Smith',
          orderedDate: '2023-10-15T10:30:00.000Z',
          status: 'active',
          serviceRequest,
        },
      ]);
    });

    it('should handle ServiceRequest with replaces field', () => {
      const bundle = createMockServiceRequestBundle(
        createMockServiceRequest({
          id: 'order-new',
          code: {
            text: 'Updated X-Ray',
          },
          replaces: [
            {
              reference: 'ServiceRequest/order-1',
              type: 'ServiceRequest',
            },
          ],
        }),
      );

      const result = createRadiologyInvestigationViewModels(bundle);

      expect(result[0].replaces).toEqual(['order-1']);
    });

    it('should handle ServiceRequest with note field', () => {
      const bundle = createMockServiceRequestBundle(
        createMockServiceRequest({
          note: [
            {
              text: 'Patient should be fasting',
            },
          ],
        }),
      );

      const result = createRadiologyInvestigationViewModels(bundle);

      expect(result[0].note).toBe('Patient should be fasting');
    });

    it('should handle empty bundle', () => {
      const bundle = createMockServiceRequestBundle(createMockServiceRequest());
      bundle.entry = [];

      const result = createRadiologyInvestigationViewModels(bundle);
      expect(result).toEqual([]);
    });

    it('should match ImagingStudy to ServiceRequest and include in view model', () => {
      const serviceRequest = createMockServiceRequest({
        code: { text: 'CT Scan' },
        priority: 'routine',
      });
      const imagingStudy = createMockImagingStudy();
      const bundle = createMockBundleWithServiceRequestAndImagingStudy(
        serviceRequest,
        [imagingStudy],
      );

      const result = createRadiologyInvestigationViewModels(bundle);

      expect(result).toHaveLength(1);
      expect(result[0].imagingStudies).toEqual([
        {
          id: 'imaging-1',
          StudyInstanceUIDs: '1.2.840.113619.2.55.3.1',
          status: 'available',
        },
      ]);
    });

    it('should handle multiple ImagingStudies for a single ServiceRequest', () => {
      const serviceRequest = createMockServiceRequest({
        code: { text: 'MRI' },
        requester: { display: 'Dr. Jones' },
        occurrencePeriod: { start: '2023-10-16T14:00:00.000Z' },
      });
      const imagingStudy1 = createMockImagingStudy();
      const imagingStudy2 = createMockImagingStudy({
        id: 'imaging-2',
        identifier: [
          {
            system: 'urn:dicom:uid',
            value: '1.2.840.113619.2.55.3.2',
          },
        ],
      });
      const bundle = createMockBundleWithServiceRequestAndImagingStudy(
        serviceRequest,
        [imagingStudy1, imagingStudy2],
      );

      const result = createRadiologyInvestigationViewModels(bundle);

      expect(result).toHaveLength(1);
      expect(result[0].imagingStudies).toHaveLength(2);
      expect(result[0].imagingStudies?.[0].StudyInstanceUIDs).toBe(
        '1.2.840.113619.2.55.3.1',
      );
      expect(result[0].imagingStudies?.[1].StudyInstanceUIDs).toBe(
        '1.2.840.113619.2.55.3.2',
      );
    });

    it('should not include ImagingStudies without DICOM UID identifier', () => {
      const serviceRequest = createMockServiceRequest({
        code: { text: 'Ultrasound' },
        priority: 'routine',
        requester: { display: 'Dr. Brown' },
        occurrencePeriod: { start: '2023-10-17T09:00:00.000Z' },
      });
      const imagingStudy = createMockImagingStudy({
        identifier: [
          {
            system: 'other-system',
            value: 'some-other-id',
          },
        ],
      });
      const bundle = createMockBundleWithServiceRequestAndImagingStudy(
        serviceRequest,
        [imagingStudy],
      );

      const result = createRadiologyInvestigationViewModels(bundle);

      expect(result).toHaveLength(1);
      expect(result[0].imagingStudies).toEqual([
        {
          id: 'imaging-1',
          StudyInstanceUIDs: '',
          status: 'available',
        },
      ]);
    });

    it('should handle ServiceRequest with basedOn field', () => {
      const bundle = createMockServiceRequestBundle(
        createMockServiceRequest({
          id: 'linked-order',
          basedOn: [
            {
              reference: 'ServiceRequest/primary-order',
              type: 'ServiceRequest',
            },
          ],
        }),
      );

      const result = createRadiologyInvestigationViewModels(bundle);

      expect(result[0].basedOn).toEqual(['primary-order']);
    });
  });

  describe('getAvailableImagingStudies', () => {
    it('should return empty array when no imaging studies provided', () => {
      const result = getAvailableImagingStudies(undefined);
      expect(result).toEqual([]);
    });

    it('should return empty array when imaging studies array is empty', () => {
      const result = getAvailableImagingStudies([]);
      expect(result).toEqual([]);
    });

    it('should return only studies with status "available"', () => {
      const result = getAvailableImagingStudies(mockImagingStudies);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('study-1');
      expect(result[1].id).toBe('study-3');
    });

    it('should return empty array when no studies have status "available"', () => {
      const result = getAvailableImagingStudies(
        mockImagingStudiesWithoutAvailable,
      );

      expect(result).toEqual([]);
    });
  });

  describe('groupInvestigationsByPrimaryOrder', () => {
    it('should return standalone orders unchanged', () => {
      const investigations = [
        createMockRadiologyInvestigation('1', 'X-Ray', 'stat'),
        createMockRadiologyInvestigation('2', 'CT Scan', 'routine'),
      ];

      const result = groupInvestigationsByPrimaryOrder(investigations);

      expect(result).toHaveLength(2);
      expect(result[0].linkedOrders).toBeUndefined();
    });

    it('should group linked orders with primary order', () => {
      const investigations = [
        createMockRadiologyInvestigation('primary-1', 'X-Ray', 'stat'),
        {
          ...createMockRadiologyInvestigation(
            'linked-1',
            'Follow-up',
            'routine',
          ),
          basedOn: ['primary-1'],
        },
      ];

      const result = groupInvestigationsByPrimaryOrder(investigations);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('primary-1');
      expect(result[0].linkedOrders).toHaveLength(1);
      expect(result[0].linkedOrders?.[0].id).toBe('linked-1');
    });

    it('should handle mixed standalone and primary with linked orders', () => {
      const investigations = [
        createMockRadiologyInvestigation('standalone-1', 'CT Scan', 'stat'),
        createMockRadiologyInvestigation('primary-1', 'X-Ray', 'routine'),
        {
          ...createMockRadiologyInvestigation(
            'linked-1',
            'X-Ray Follow-up',
            'routine',
          ),
          basedOn: ['primary-1'],
        },
        createMockRadiologyInvestigation('standalone-2', 'MRI', 'stat'),
      ];

      const result = groupInvestigationsByPrimaryOrder(investigations);

      expect(result).toHaveLength(3);
      expect(result.find((r) => r.id === 'standalone-1')).toBeDefined();
      expect(result.find((r) => r.id === 'standalone-2')).toBeDefined();

      const primaryGroup = result.find((r) => r.id === 'primary-1');
      expect(primaryGroup).toBeDefined();
      expect(primaryGroup?.linkedOrders).toHaveLength(1);
      expect(primaryGroup?.linkedOrders?.[0].id).toBe('linked-1');
    });
  });

  describe('toCancellationDetails', () => {
    const record = (overrides: Record<string, unknown> = {}) =>
      ({
        resourceType: 'ServiceRequest',
        id: 'cancel-record',
        status: 'completed',
        intent: 'order',
        subject: { reference: 'Patient/1' },
        ...overrides,
      }) as never;

    it('reads the reason, note, who cancelled and when from the cancellation record', () => {
      const details = toCancellationDetails(
        record({
          reasonCode: [{ text: 'Order no longer required' }],
          note: [{ text: 'ordered twice' }],
          requester: { display: 'Super Man' },
          authoredOn: '2026-11-27T12:10:48+00:00',
        }),
      );

      expect(details).toEqual({
        reason: 'Order no longer required',
        note: 'ordered twice',
        cancelledBy: 'Super Man',
        cancelledOn: '2026-11-27T12:10:48+00:00',
      });
    });

    it('falls back to the coding display when the reason has no text', () => {
      const details = toCancellationDetails(
        record({
          reasonCode: [
            { coding: [{ code: 'r-1', display: 'Duplicate order' }] },
          ],
        }),
      );

      expect(details?.reason).toBe('Duplicate order');
    });

    it('leaves out the fields the record does not carry', () => {
      const details = toCancellationDetails(
        record({ reasonCode: [{ text: 'Duplicate order' }] }),
      );

      expect(details).toEqual({ reason: 'Duplicate order' });
    });

    it.each([
      ['no record', undefined],
      ['a record with no details', record()],
    ])('returns undefined for %s', (_label, input) => {
      expect(toCancellationDetails(input)).toBeUndefined();
    });
  });

  describe('createRadiologyInvestigationViewModels billing exempt', () => {
    const url = 'http://fhir.bahmni.org/ext/service-request/isbillingexempt';

    const modelFor = (extension?: object[]) =>
      createRadiologyInvestigationViewModels({
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [
          {
            resource: {
              resourceType: 'ServiceRequest',
              id: 'order-1',
              status: 'active',
              intent: 'order',
              subject: { reference: 'Patient/1' },
              code: { text: 'Chest X-Ray' },
              priority: 'routine',
              requester: { display: 'Dr Test' },
              occurrencePeriod: { start: '2026-11-25T10:00:00Z' },
              ...(extension && { extension }),
            },
          },
        ],
      } as never)[0];

    it('flags a boolean true extension', () => {
      expect(modelFor([{ url, valueBoolean: true }]).billingExempt).toBe(true);
    });

    it('flags a string "true" extension', () => {
      expect(modelFor([{ url, valueString: 'true' }]).billingExempt).toBe(true);
    });

    it.each([
      ['false', [{ url, valueBoolean: false }]],
      ['another extension', [{ url: 'http://x/other', valueBoolean: true }]],
      ['no extension', undefined],
    ])('does not flag %s', (_label, extension) => {
      expect(modelFor(extension).billingExempt).toBeUndefined();
    });
  });
});
