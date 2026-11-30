import type { Bundle, ServiceRequest } from 'fhir/r4';
import { get, post } from '../../api';
import {
  CREATE_SERVICE_REQUEST_URL,
  LINKED_SERVICE_REQUESTS_URL,
  SERVICE_REQUEST_URL,
} from '../constants';
import {
  cancelServiceRequest,
  getActiveLinkedServiceRequests,
  getCancellationRecord,
  getServiceRequestById,
} from '../orderRequestService';

jest.mock('../../api');
const mockGet = get as jest.MockedFunction<typeof get>;
const mockPost = post as jest.MockedFunction<typeof post>;

const original: ServiceRequest = {
  resourceType: 'ServiceRequest',
  id: 'order-1',
  status: 'active',
  intent: 'order',
  priority: 'routine',
  code: { text: 'Chest X-ray' },
  subject: { reference: 'Patient/p-1' },
  encounter: { reference: 'Encounter/e-1' },
  requester: { reference: 'Practitioner/pr-1', display: 'Dr Smith' },
};

const bundleOf = (...resources: ServiceRequest[]): Bundle<ServiceRequest> => ({
  resourceType: 'Bundle',
  type: 'searchset',
  entry: resources.map((resource) => ({ resource })),
});

describe('getServiceRequestById', () => {
  it('fetches the order by uuid', async () => {
    mockGet.mockResolvedValue(original);

    await expect(getServiceRequestById('order-1')).resolves.toBe(original);
    expect(mockGet).toHaveBeenCalledWith(SERVICE_REQUEST_URL('order-1'));
  });
});

describe('getCancellationRecord', () => {
  const cancellation = (
    overrides: Partial<ServiceRequest>,
  ): ServiceRequest => ({
    ...original,
    id: 'cancel-record',
    status: 'completed',
    replaces: [{ reference: 'ServiceRequest/order-1' }],
    ...overrides,
  });

  it('asks for the orders based on the cancelled order', async () => {
    mockGet.mockResolvedValue(bundleOf());

    await getCancellationRecord('order-1');

    expect(mockGet).toHaveBeenCalledWith(
      LINKED_SERVICE_REQUESTS_URL('order-1'),
    );
  });

  it('returns the record that replaces the order', async () => {
    const record = cancellation({});
    mockGet.mockResolvedValue(
      bundleOf({ ...original, id: 'retake-1' }, record),
    );

    await expect(getCancellationRecord('order-1')).resolves.toBe(record);
  });

  it('ignores a record that replaces a different order', async () => {
    mockGet.mockResolvedValue(
      bundleOf(
        cancellation({ replaces: [{ reference: 'ServiceRequest/order-2' }] }),
      ),
    );

    await expect(getCancellationRecord('order-1')).resolves.toBeUndefined();
  });

  it('returns undefined when nothing was found', async () => {
    mockGet.mockResolvedValue({ resourceType: 'Bundle', type: 'searchset' });

    await expect(getCancellationRecord('order-1')).resolves.toBeUndefined();
  });
});

describe('getActiveLinkedServiceRequests', () => {
  const linked = (overrides: Partial<ServiceRequest>): ServiceRequest => ({
    ...original,
    id: 'retake-1',
    ...overrides,
  });

  it('queries the orders based on the order', async () => {
    mockGet.mockResolvedValue(bundleOf());

    await getActiveLinkedServiceRequests('order-1');

    expect(mockGet).toHaveBeenCalledWith(
      LINKED_SERVICE_REQUESTS_URL('order-1'),
    );
  });

  it('returns live linked orders only', async () => {
    mockGet.mockResolvedValue(
      bundleOf(
        original,
        linked({ id: 'retake-1' }),
        linked({
          id: 'cancel-record',
          replaces: [{ reference: 'ServiceRequest/x' }],
        }),
        linked({ id: 'cancelled', status: 'revoked' }),
        linked({ id: 'mistake', status: 'entered-in-error' }),
      ),
    );

    const result = await getActiveLinkedServiceRequests('order-1');

    expect(result.map((order) => order.id)).toEqual(['retake-1']);
  });

  it('returns an empty list for an empty bundle', async () => {
    mockGet.mockResolvedValue({ resourceType: 'Bundle', type: 'searchset' });

    await expect(getActiveLinkedServiceRequests('order-1')).resolves.toEqual(
      [],
    );
  });
});

describe('cancelServiceRequest', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue(original);
    mockPost.mockResolvedValue({ resourceType: 'ServiceRequest' });
  });

  it('posts an active request that replaces the order, with the reason and note', async () => {
    await cancelServiceRequest(
      'order-1',
      'reason-uuid',
      'Duplicate order',
      ' ordered twice ',
    );

    expect(mockPost).toHaveBeenCalledWith(CREATE_SERVICE_REQUEST_URL, {
      resourceType: 'ServiceRequest',
      status: 'active',
      intent: 'order',
      priority: 'routine',
      code: original.code,
      subject: original.subject,
      encounter: original.encounter,
      requester: original.requester,
      replaces: [
        { reference: 'ServiceRequest/order-1', type: 'ServiceRequest' },
      ],
      reasonCode: [
        {
          coding: [{ code: 'reason-uuid', display: 'Duplicate order' }],
          text: 'Duplicate order',
        },
      ],
      note: [{ text: 'ordered twice' }],
    });
  });

  it.each([undefined, '', '   '])(
    'leaves the note out for %p',
    async (note) => {
      await cancelServiceRequest(
        'order-1',
        'reason-uuid',
        'Duplicate order',
        note,
      );

      expect(mockPost.mock.calls[0][1]).not.toHaveProperty('note');
    },
  );

  it('does not post when the order cannot be fetched', async () => {
    mockGet.mockRejectedValue(new Error('not found'));

    await expect(
      cancelServiceRequest('order-1', 'reason-uuid', 'Duplicate order'),
    ).rejects.toThrow('not found');
    expect(mockPost).not.toHaveBeenCalled();
  });
});
