import type { Bundle, ServiceRequest } from 'fhir/r4';
import { ServiceRequestStatus, ServiceRequestViewModel } from '../models';
import {
  filterServiceRequestReplacementEntries,
  getStatusDotClassName,
  mapServiceRequest,
} from '../utils';

const mockStyles: Record<string, string> = {
  inProgressStatus: 'inProgressStatus',
  completedStatus: 'completedStatus',
  revokedStatus: 'revokedStatus',
  unknownStatus: 'unknownStatus',
};

describe('getStatusDotClassName', () => {
  it('returns inProgressStatus for Active status', () => {
    expect(getStatusDotClassName(ServiceRequestStatus.Active, mockStyles)).toBe(
      mockStyles.inProgressStatus,
    );
  });

  it('returns completedStatus for Completed status', () => {
    expect(
      getStatusDotClassName(ServiceRequestStatus.Completed, mockStyles),
    ).toBe(mockStyles.completedStatus);
  });

  it('returns revokedStatus for Revoked status', () => {
    expect(
      getStatusDotClassName(ServiceRequestStatus.Revoked, mockStyles),
    ).toBe(mockStyles.revokedStatus);
  });

  it('returns unknownStatus for any unrecognised status', () => {
    expect(getStatusDotClassName('unknown', mockStyles)).toBe(
      mockStyles.unknownStatus,
    );
  });
});

const viewModel = (
  overrides: Partial<ServiceRequestViewModel> = {},
): ServiceRequestViewModel => ({
  id: 'order-1',
  testName: 'Chest Examination',
  priority: 'routine',
  orderedBy: 'Dr. Smith',
  orderedDate: '2026-12-01T10:00:00.000Z',
  status: 'active',
  ...overrides,
});

describe('filterServiceRequestReplacementEntries', () => {
  it('keeps the cancelled order and drops the cancellation record that replaces it', () => {
    const cancelledOrder = viewModel({ id: 'order-1', status: 'revoked' });
    const cancellationRecord = viewModel({
      id: 'cancel-record',
      status: 'completed',
      replaces: ['order-1'],
    });

    const result = filterServiceRequestReplacementEntries([
      cancelledOrder,
      cancellationRecord,
    ]);

    expect(result).toEqual([cancelledOrder]);
  });

  it('keeps orders that neither replace nor are replaced', () => {
    const orders = [viewModel({ id: 'a' }), viewModel({ id: 'b' })];

    expect(filterServiceRequestReplacementEntries(orders)).toEqual(orders);
  });

  it('drops every entry that replaces another', () => {
    const result = filterServiceRequestReplacementEntries([
      viewModel({ id: 'order-1', status: 'revoked' }),
      viewModel({ id: 'cancel-1', replaces: ['order-1'] }),
      viewModel({ id: 'order-2', status: 'revoked' }),
      viewModel({ id: 'cancel-2', replaces: ['order-2'] }),
    ]);

    expect(result.map((request) => request.id)).toEqual(['order-1', 'order-2']);
  });

  it('keeps an entry whose replaces list is empty', () => {
    const order = viewModel({ replaces: [] });

    expect(filterServiceRequestReplacementEntries([order])).toEqual([order]);
  });

  it('returns an empty list for an empty list', () => {
    expect(filterServiceRequestReplacementEntries([])).toEqual([]);
  });
});

describe('mapServiceRequest', () => {
  const order = (overrides: Partial<ServiceRequest> = {}): ServiceRequest => ({
    resourceType: 'ServiceRequest',
    id: 'order-1',
    status: 'active',
    intent: 'order',
    subject: { reference: 'Patient/123' },
    code: { text: 'Chest Examination' },
    priority: 'routine',
    requester: { display: 'Dr. Smith' },
    occurrencePeriod: { start: '2026-12-01T10:00:00.000Z' },
    ...overrides,
  });

  const bundleOf = (...orders: ServiceRequest[]): Bundle<ServiceRequest> => ({
    resourceType: 'Bundle',
    type: 'searchset',
    entry: orders.map((resource) => ({ resource })),
  });

  const cancellationRecord = () =>
    order({
      id: 'cancel-record',
      status: 'completed',
      replaces: [{ reference: 'ServiceRequest/order-1' }],
      reasonCode: [{ text: 'Order got cancelled' }],
      requester: { display: 'Sarah Johnson' },
      authoredOn: '2026-12-02T09:30:00+00:00',
    });

  it('maps the order fields and lower-cases the status', () => {
    const [mapped] = mapServiceRequest(bundleOf(order({ status: 'revoked' })));

    expect(mapped).toEqual({
      id: 'order-1',
      testName: 'Chest Examination',
      priority: 'routine',
      orderedBy: 'Dr. Smith',
      orderedDate: '2026-12-01T10:00:00.000Z',
      status: 'revoked',
      serviceRequest: order({ status: 'revoked' }),
    });
  });

  it('attaches the details of the cancellation record in the bundle to the cancelled order', () => {
    const mapped = mapServiceRequest(
      bundleOf(order({ status: 'revoked' }), cancellationRecord()),
    );

    expect(mapped.find((request) => request.id === 'order-1')).toEqual(
      expect.objectContaining({
        cancellationDetails: {
          reason: 'Order got cancelled',
          cancelledBy: 'Sarah Johnson',
          cancelledOn: '2026-12-02T09:30:00+00:00',
        },
      }),
    );
  });

  it('keeps the replaced ids on the cancellation record and gives it no details', () => {
    const mapped = mapServiceRequest(
      bundleOf(order({ status: 'revoked' }), cancellationRecord()),
    );
    const record = mapped.find((request) => request.id === 'cancel-record');

    expect(record?.replaces).toEqual(['order-1']);
    expect(record).not.toHaveProperty('cancellationDetails');
  });

  it('leaves the details out when the cancellation record is not in the bundle', () => {
    const [mapped] = mapServiceRequest(bundleOf(order({ status: 'revoked' })));

    expect(mapped).not.toHaveProperty('cancellationDetails');
  });

  it('returns an empty list for a bundle without entries', () => {
    expect(
      mapServiceRequest({ resourceType: 'Bundle', type: 'searchset' }),
    ).toEqual([]);
  });
});
