import { parseBedId } from '../bedId';

describe('parseBedId', () => {
  it.each([
    ['1', 1],
    ['12', 12],
    ['2147483647', 2147483647],
  ])('DEF-DATA-03 / BM-DATA-23: %p is the bed id %p', (value, expected) => {
    expect(parseBedId(value)).toBe(expected);
  });

  it.each([
    undefined,
    '',
    '0',
    '-1',
    '1.5',
    ' 7',
    '7 ',
    '00012',
    '1e3',
    '5f0b3c7e-0d5a-4f3c-9c3e-2b8a8e8d9a11',
    '2147483648',
    '123456789012',
  ])('DEF-DATA-03 / BM-DATA-23: %p is never sent to the server', (value) => {
    expect(parseBedId(value)).toBeNull();
  });
});
