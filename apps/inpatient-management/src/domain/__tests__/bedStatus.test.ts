import { normaliseBedStatus } from '../bedStatus';

describe('normaliseBedStatus', () => {
  it.each([
    ['AVAILABLE', 5, 'AVAILABLE'],
    ['OCCUPIED', 5, 'OCCUPIED'],
    ['FOO', 5, 'OCCUPIED'],
    ['', 5, 'OCCUPIED'],
    [null, 5, 'OCCUPIED'],
    ['AVAILABLE', null, null],
    [null, null, null],
  ])(
    'BM-DATA-08: raw status %p with bed id %p is %p',
    (raw, bedId, expected) => {
      expect(normaliseBedStatus(raw, bedId)).toBe(expected);
    },
  );
});
