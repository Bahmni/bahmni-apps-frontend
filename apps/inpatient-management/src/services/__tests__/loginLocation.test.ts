import { getUserLoginLocation } from '@bahmni/services';
import { readLoginLocationUuid } from '../loginLocation';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getUserLoginLocation: jest.fn(),
}));

const mockGetLocation = getUserLoginLocation as jest.Mock;

describe('readLoginLocationUuid', () => {
  it('returns the uuid of the login location cookie', () => {
    mockGetLocation.mockReturnValue({ uuid: 'L1', name: 'General Ward' });

    expect(readLoginLocationUuid()).toBe('L1');
  });

  it('BM-QUEUE-12: returns undefined, and does not throw, when the cookie is absent or invalid', () => {
    mockGetLocation.mockImplementation(() => {
      throw new Error('no cookie');
    });

    expect(readLoginLocationUuid()).toBeUndefined();
  });
});
