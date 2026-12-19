import { get } from '@bahmni/services';
import { searchPatientsForQueues } from '../patientSearch';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
}));

const mockGet = get as jest.Mock;

const LUCENE_URL = '/openmrs/ws/rest/v1/bahmni/search/patient/lucene';

beforeEach(() => mockGet.mockReset());

describe('searchPatientsForQueues', () => {
  it('BM-QUEUE-37, FR-QUEUE-022: sends the dedicated lucene request with exactly the legacy parameter set (no name-or-id search parameters) and the trimmed term', async () => {
    mockGet.mockResolvedValue({ pageOfResults: [{ uuid: 'P1' }] });

    const rows = await searchPatientsForQueues({
      term: '  SpikeOne ',
      loginLocationUuid: 'L1',
    });

    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith(LUCENE_URL, {
      params: {
        filterOnAllIdentifiers: true,
        q: 'SpikeOne',
        startIndex: 0,
        identifier: 'SpikeOne',
        loginLocationUuid: 'L1',
      },
    });
    expect(rows).toEqual([{ uuid: 'P1' }]);
  });

  it('BM-QUEUE-40: the filter-out attribute pair is sent only when it is configured', async () => {
    mockGet.mockResolvedValue({ pageOfResults: [] });

    await searchPatientsForQueues({
      term: 'x',
      loginLocationUuid: 'L1',
      filterOut: { attrName: 'unknownPatient', attrValue: 'true' },
    });
    expect(mockGet.mock.calls[0][1].params).toMatchObject({
      attributeToFilterOut: 'unknownPatient',
      attributeValueToFilterOut: 'true',
    });

    await searchPatientsForQueues({ term: 'x', loginLocationUuid: 'L1' });
    expect(mockGet.mock.calls[1][1].params).not.toHaveProperty(
      'attributeToFilterOut',
    );
    expect(mockGet.mock.calls[1][1].params).not.toHaveProperty(
      'attributeValueToFilterOut',
    );

    await searchPatientsForQueues({
      term: 'x',
      loginLocationUuid: 'L1',
      filterOut: { attrName: '', attrValue: '' },
    });
    expect(mockGet.mock.calls[2][1].params).not.toHaveProperty(
      'attributeToFilterOut',
    );
  });

  it('FR-QUEUE-023: a response without a pageOfResults array gives no rows', async () => {
    mockGet.mockResolvedValue({});

    await expect(
      searchPatientsForQueues({ term: 'x', loginLocationUuid: 'L1' }),
    ).resolves.toEqual([]);
  });
});
