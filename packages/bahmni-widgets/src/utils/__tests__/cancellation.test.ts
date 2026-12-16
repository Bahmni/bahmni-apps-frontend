import type { ServiceRequest } from 'fhir/r4';
import {
  getCancellationDetailsByReplacedId,
  extractCancellationDetails,
  hasCancellationDetails,
} from '../cancellation';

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
