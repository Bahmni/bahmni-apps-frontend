import type { ServiceRequest } from 'fhir/r4';
import {
  FormattedLabInvestigations,
  LabInvestigationPriority,
} from '../../labinvestigation/models';
import {
  extractCancellationDetails,
  getCancellationDetailsByReplacedId,
  getOrderTooltipData,
  hasCancellationDetails,
  indexServiceRequestsById,
  updateInvestigationsWithReportInfo,
} from '../Investigations';

describe('indexServiceRequestsById', () => {
  it('indexes the service requests by id and skips the ones without an id', () => {
    const first = {
      resourceType: 'ServiceRequest',
      id: 'sr-1',
    } as ServiceRequest;
    const noId = { resourceType: 'ServiceRequest' } as ServiceRequest;

    const index = indexServiceRequestsById([first, noId]);

    expect(index.size).toBe(1);
    expect(index.get('sr-1')).toBe(first);
  });
});

describe('updateInvestigationsWithReportInfo', () => {
  it('should enrich tests with reportIds and attachments', () => {
    const mockTests = [
      {
        id: 'test-1',
        testName: 'Blood Test',
        priority: LabInvestigationPriority.routine,
        orderedBy: 'Dr. Smith',
        orderedDate: '2024-01-01',
        formattedDate: 'January 1, 2024',
        testType: 'Single Test',
      },
      {
        id: 'test-2',
        testName: 'Urine Test',
        priority: LabInvestigationPriority.stat,
        orderedBy: 'Dr. Jones',
        orderedDate: '2024-01-02',
        formattedDate: 'January 2, 2024',
        testType: 'Panel',
      },
    ] as FormattedLabInvestigations[];

    const mockReports = [
      {
        resourceType: 'DiagnosticReport' as const,
        id: 'report-1',
        status: 'final' as const,
        code: { text: 'Test' },
        basedOn: [{ reference: 'ServiceRequest/test-1' }],
      },
      {
        resourceType: 'DiagnosticReport' as const,
        id: 'report-2',
        status: 'amended' as const,
        code: { text: 'Test' },
        basedOn: [{ reference: 'ServiceRequest/test-2' }],
        presentedForm: [
          {
            id: 'attachment-1',
            url: 'https://example.com/report.pdf',
            contentType: 'application/pdf',
          },
        ],
      },
    ];

    const result = updateInvestigationsWithReportInfo(mockTests, mockReports);

    expect(result).toHaveLength(2);
    expect(result[0].reportIds).toEqual(['report-1']);
    expect(result[0].attachments).toBeUndefined();
    expect(result[1].reportIds).toEqual(['report-2']);
    expect(result[1].attachments).toBeDefined();
    expect(result[1].attachments).toHaveLength(1);
    expect(result[1].attachments?.[0].url).toBe(
      'https://example.com/report.pdf',
    );
  });

  it('should return tests unchanged when no diagnostic reports', () => {
    const mockTests = [
      {
        id: 'test-1',
        testName: 'Blood Test',
        priority: LabInvestigationPriority.routine,
        orderedBy: 'Dr. Smith',
        orderedDate: '2024-01-01',
        formattedDate: 'January 1, 2024',
        testType: 'Single Test',
      },
    ] as FormattedLabInvestigations[];

    const result = updateInvestigationsWithReportInfo(mockTests, undefined);

    expect(result).toEqual(mockTests);
  });

  it('should filter out non-processed statuses', () => {
    const mockTests = [
      {
        id: 'test-1',
        testName: 'Blood Test',
        priority: LabInvestigationPriority.routine,
        orderedBy: 'Dr. Smith',
        orderedDate: '2024-01-01',
        formattedDate: 'January 1, 2024',
        testType: 'Single Test',
      },
    ] as FormattedLabInvestigations[];

    const mockReports = [
      {
        resourceType: 'DiagnosticReport' as const,
        id: 'report-1',
        status: 'registered' as const,
        code: { text: 'Test' },
        basedOn: [{ reference: 'ServiceRequest/test-1' }],
      },
    ];

    const result = updateInvestigationsWithReportInfo(mockTests, mockReports);

    expect(result[0].reportIds).toBeUndefined();
  });

  it('should handle multiple reports for the same test', () => {
    const mockTests = [
      {
        id: 'test-1',
        testName: 'Blood Test',
        priority: LabInvestigationPriority.routine,
        orderedBy: 'Dr. Smith',
        orderedDate: '2024-01-01',
        formattedDate: 'January 1, 2024',
        testType: 'Single Test',
      },
    ] as FormattedLabInvestigations[];

    const mockReports = [
      {
        resourceType: 'DiagnosticReport' as const,
        id: 'report-1',
        status: 'final' as const,
        code: { text: 'Test' },
        basedOn: [{ reference: 'ServiceRequest/test-1' }],
        presentedForm: [
          {
            id: 'attachment-1',
            url: 'https://example.com/report1.pdf',
            contentType: 'application/pdf',
          },
        ],
      },
      {
        resourceType: 'DiagnosticReport' as const,
        id: 'report-2',
        status: 'amended' as const,
        code: { text: 'Test' },
        basedOn: [{ reference: 'ServiceRequest/test-1' }],
        presentedForm: [
          {
            id: 'attachment-2',
            url: 'https://example.com/report2.pdf',
            contentType: 'application/pdf',
          },
        ],
      },
    ];

    const result = updateInvestigationsWithReportInfo(mockTests, mockReports);

    expect(result).toHaveLength(1);
    expect(result[0].reportIds).toEqual(['report-1', 'report-2']);
    expect(result[0].attachments).toBeDefined();
    expect(result[0].attachments).toHaveLength(2);
    expect(result[0].attachments?.[0].url).toBe(
      'https://example.com/report1.pdf',
    );
    expect(result[0].attachments?.[1].url).toBe(
      'https://example.com/report2.pdf',
    );
  });
});

const record = (overrides: Partial<ServiceRequest> = {}): ServiceRequest => ({
  resourceType: 'ServiceRequest',
  id: 'cancel-record',
  status: 'completed',
  intent: 'order',
  subject: { reference: 'Patient/1' },
  ...overrides,
});

describe('cancellation utilities', () => {
  describe('hasCancellationDetails', () => {
    it.each([
      ['undefined', undefined],
      ['an empty object', {}],
      ['an object whose fields are empty', { reason: '', note: undefined }],
    ])('is false for %s', (_, details) => {
      expect(hasCancellationDetails(details)).toBe(false);
    });

    it.each([
      ['a reason', { reason: 'Duplicate order' }],
      ['a note', { note: 'patient moved away' }],
      ['who cancelled', { cancelledBy: 'Sarah Johnson' }],
      ['when it was cancelled', { cancelledOn: '2026-11-27T12:10:48+00:00' }],
    ])('is true when the details carry %s', (_, details) => {
      expect(hasCancellationDetails(details)).toBe(true);
    });
  });

  describe('extractCancellationDetails', () => {
    it('reads the reason, note, who cancelled and when from the cancellation record', () => {
      const details = extractCancellationDetails(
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
      const details = extractCancellationDetails(
        record({
          reasonCode: [
            { coding: [{ code: 'r-1', display: 'Duplicate order' }] },
          ],
        }),
      );

      expect(details?.reason).toBe('Duplicate order');
    });

    it('leaves out the fields the record does not carry', () => {
      const details = extractCancellationDetails(
        record({ reasonCode: [{ text: 'Duplicate order' }] }),
      );

      expect(details).toEqual({ reason: 'Duplicate order' });
    });

    it('reads only the note when that is all the record carries', () => {
      expect(
        extractCancellationDetails(record({ note: [{ text: 'just a note' }] })),
      ).toEqual({ note: 'just a note' });
    });

    it.each([
      ['no record', undefined],
      ['a record with no details', record()],
    ])('returns undefined for %s', (_label, input) => {
      expect(extractCancellationDetails(input)).toBeUndefined();
    });
  });

  describe('getCancellationDetailsByReplacedId', () => {
    const cancelledOrder = record({ id: 'order-1', status: 'revoked' });

    const cancellationOf = (
      replacedReferences: string[],
      overrides: Partial<ServiceRequest> = {},
    ): ServiceRequest =>
      record({
        id: 'cancel-1',
        replaces: replacedReferences.map((reference) => ({ reference })),
        reasonCode: [{ text: 'Order got cancelled' }],
        requester: { display: 'Dr. Who' },
        authoredOn: '2026-12-01T10:00:00+00:00',
        ...overrides,
      });

    const expectedDetails = {
      reason: 'Order got cancelled',
      cancelledBy: 'Dr. Who',
      cancelledOn: '2026-12-01T10:00:00+00:00',
    };

    it('maps the cancelled order id to the details of its cancellation record', () => {
      const result = getCancellationDetailsByReplacedId([
        cancelledOrder,
        cancellationOf(['ServiceRequest/order-1']),
      ]);

      expect(result.size).toBe(1);
      expect(result.get('order-1')).toEqual(expectedDetails);
    });

    it('accepts a bare id as the replaces reference', () => {
      const result = getCancellationDetailsByReplacedId([
        cancellationOf(['order-1']),
      ]);

      expect(result.get('order-1')).toEqual(expectedDetails);
    });

    it('maps every order that one cancellation record replaces', () => {
      const result = getCancellationDetailsByReplacedId([
        cancellationOf(['ServiceRequest/order-1', 'ServiceRequest/order-2']),
      ]);

      expect(result.get('order-1')).toEqual(expectedDetails);
      expect(result.get('order-2')).toEqual(expectedDetails);
    });

    it('leaves out orders that have no cancellation record in the list', () => {
      const result = getCancellationDetailsByReplacedId([
        cancelledOrder,
        record({ id: 'order-3' }),
      ]);

      expect(result.size).toBe(0);
    });

    it('skips a cancellation record that carries no details', () => {
      const result = getCancellationDetailsByReplacedId([
        cancellationOf(['ServiceRequest/order-1'], {
          reasonCode: undefined,
          requester: undefined,
          authoredOn: undefined,
        }),
      ]);

      expect(result.size).toBe(0);
    });

    it('skips replaces entries without a reference', () => {
      const result = getCancellationDetailsByReplacedId([
        record({
          id: 'cancel-1',
          replaces: [{}],
          reasonCode: [{ text: 'Order got cancelled' }],
        }),
      ]);

      expect(result.size).toBe(0);
    });

    it('returns an empty map for an empty list', () => {
      expect(getCancellationDetailsByReplacedId([]).size).toBe(0);
    });
  });
});

describe('getOrderTooltipData', () => {
  const t = (key: string) => key;
  const cancellation = {
    reason: 'Duplicate order',
    note: 'ordered twice',
    cancelledBy: 'Super Man',
    cancelledOn: '2026-11-27T12:10:48+00:00',
  };

  it('returns null when there is no order note and no cancellation', () => {
    expect(getOrderTooltipData(undefined, undefined, t)).toBeNull();
  });

  it('returns only the order note when the order is not cancelled', () => {
    expect(getOrderTooltipData('urgent', undefined, t)).toEqual({
      orderNote: 'urgent',
      cancelledOnBy: '',
      reasonAndNote: [],
    });
  });

  it('keeps the order note and the cancellation lines when the notes differ', () => {
    const data = getOrderTooltipData('urgent', cancellation, t);

    expect(data?.orderNote).toBe('urgent');
    expect(data?.reasonAndNote).toEqual([
      { id: 'reason', text: 'Duplicate order' },
      { id: 'note', text: 'ordered twice' },
    ]);
    expect(data?.cancelledOnBy).toContain('ORDER_CANCELLED_BY Super Man');
  });

  it('drops the order note when it is the same as the cancellation note', () => {
    const data = getOrderTooltipData('ordered twice', cancellation, t);

    expect(data?.orderNote).toBeUndefined();
    expect(data?.reasonAndNote).toHaveLength(2);
  });

  it('leaves out the empty reason, note and footer parts', () => {
    const data = getOrderTooltipData(undefined, { reason: 'Mistake' }, t);

    expect(data?.reasonAndNote).toEqual([{ id: 'reason', text: 'Mistake' }]);
    expect(data?.cancelledOnBy).toBe('');
  });
});
