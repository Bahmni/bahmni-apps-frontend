import { render, screen } from '@testing-library/react';
import {
  addQueueTexts,
  queueTileRow,
} from '../../queueLookup/__tests__/__mocks__/queueMocks';
import {
  QUEUE_TILE_LIST_TEST_ID,
  QUEUE_TILE_SENTINEL_TEST_ID,
} from '../../queueLookup/constants';
import { QueueTileList } from '../QueueTileList';

const makeRows = (count: number) =>
  Array.from({ length: count }, (_, position) => queueTileRow(`P${position}`));

const tiles = () => screen.queryAllByRole('button');

beforeAll(() => {
  addQueueTexts();
  // jsdom has no IntersectionObserver; the batches are proven by the design-system `WindowedTileList` test.
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
});

describe('QueueTileList', () => {
  it('shows the rows as tiles in server order, with the list test id and no sentinel when all fit one batch', () => {
    render(<QueueTileList rows={makeRows(3)} showExtraId onOpen={jest.fn()} />);

    expect(screen.getByTestId(QUEUE_TILE_LIST_TEST_ID)).toBeInTheDocument();
    expect(tiles().map((tile) => tile.getAttribute('aria-label'))).toEqual([
      'Name P0, EXTRA-P0',
      'Name P1, EXTRA-P1',
      'Name P2, EXTRA-P2',
    ]);
    expect(screen.queryByTestId(QUEUE_TILE_SENTINEL_TEST_ID)).toBeNull();
  });

  it('renders only a first batch of a long list and a sentinel for the rest', () => {
    render(
      <QueueTileList
        rows={makeRows(400)}
        showExtraId={false}
        onOpen={jest.fn()}
      />,
    );

    expect(tiles().length).toBeGreaterThan(0);
    expect(tiles().length).toBeLessThan(400);
    expect(screen.getByTestId(QUEUE_TILE_SENTINEL_TEST_ID)).toBeInTheDocument();
  });
});
