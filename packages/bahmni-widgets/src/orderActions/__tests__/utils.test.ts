import { toCancellationDetails } from '../utils';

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
        reasonCode: [{ coding: [{ code: 'r-1', display: 'Duplicate order' }] }],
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
