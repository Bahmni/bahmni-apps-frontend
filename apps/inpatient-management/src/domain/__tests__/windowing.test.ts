import { getWindowBatchSize } from '../windowing';

describe('getWindowBatchSize', () => {
  it.each([
    [1280, 800, 52],
    [1920, 1080, 104],
    [0, 0, 1],
  ])(
    'BM-QUEUE-27: a %ix%i window renders %i tiles per batch (never less than 1)',
    (width, height, expected) => {
      expect(getWindowBatchSize(width, height)).toBe(expected);
    },
  );
});
