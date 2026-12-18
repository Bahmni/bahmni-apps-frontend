import { get } from '@bahmni/services';
import { getRoomPatientList } from '../wardList';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
}));

describe('getRoomPatientList', () => {
  it('FR-DATA-016: sends the handler, the room and the full representation, and takes the headings from the rows', async () => {
    (get as jest.Mock).mockResolvedValueOnce([
      { Bed: 'G1', Name: 'Jane' },
      { Bed: 'G2' },
    ]);

    const list = await getRoomPatientList({
      handler: 'wardPatients',
      roomName: 'Room-1',
    });

    expect(get).toHaveBeenCalledWith('/openmrs/ws/rest/v1/bahmnicore/sql', {
      params: { q: 'wardPatients', v: 'full', location_name: 'Room-1' },
    });
    expect(list.headings).toEqual(['Bed', 'Name']);
    expect(list.rows).toHaveLength(2);
  });
});
