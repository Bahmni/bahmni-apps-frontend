import { getWindowBatchSize } from '../windowing';

describe('getWindowBatchSize', () => {
  it.each([
    [1280, 800, 52],
    [1920, 1080, 104],
    [0, 0, 1],
  ])(
    'a %ix%i window renders %i tiles per batch (never less than 1)',
    (width, height, expected) => {
      expect(getWindowBatchSize(width, height)).toBe(expected);
    },
  );

  it('measures the batch in tiles of the given edge', () => {
    expect(getWindowBatchSize(1280, 800, 200)).toBe(13);
  });
});
