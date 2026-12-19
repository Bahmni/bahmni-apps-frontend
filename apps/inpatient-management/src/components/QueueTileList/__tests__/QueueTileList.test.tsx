import { act, render, screen } from '@testing-library/react';
import { QUEUE_TILE_SENTINEL_TEST_ID } from '../../../constants/queue';
import type { QueueRowView } from '../../../domain/mapQueueRow';
import { QueueTileList } from '../QueueTileList';

const originalSize = { width: window.innerWidth, height: window.innerHeight };

const setWindowSize = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    writable: true,
    value: height,
  });
};

const makeRows = (count: number, prefix = 'P'): QueueRowView[] =>
  Array.from({ length: count }, (_, position) => ({
    uuid: `${prefix}${position}`,
    name: `Name ${prefix}${position}`,
    identifier: `ID-${prefix}${position}`,
    extraIdentifier: `ID-${prefix}${position}`,
    activeVisitUuid: null,
    hasBeenAdmitted: false,
    display: '',
  }));

const tiles = () => screen.queryAllByRole('button');
const sentinel = () => screen.queryByTestId(QUEUE_TILE_SENTINEL_TEST_ID);
const reachSentinel = () =>
  act(() => {
    globalThis.triggerIntersection(sentinel() as Element, true);
  });

const renderList = (rows: QueueRowView[]) => {
  const view = render(
    <QueueTileList rows={rows} showExtraId={false} onOpen={jest.fn()} />,
  );
  return {
    rerenderWith: (next: QueueRowView[]) =>
      view.rerender(
        <QueueTileList rows={next} showExtraId={false} onOpen={jest.fn()} />,
      ),
  };
};

afterEach(() => {
  setWindowSize(originalSize.width, originalSize.height);
});

// The batch size formula is proven by windowing.test.ts; these tests prove that the list grows and resets by batches.
describe('QueueTileList', () => {
  it('BM-QUEUE-27: a first batch is rendered, one more batch each time the sentinel is reached until the last row, in server order', () => {
    setWindowSize(1280, 800);
    renderList(makeRows(150));

    const batch = tiles().length;
    expect(batch).toBeGreaterThan(0);
    expect(batch).toBeLessThan(150);
    reachSentinel();
    expect(tiles()).toHaveLength(batch * 2);
    reachSentinel();
    expect(tiles()).toHaveLength(150);
    expect(sentinel()).toBeNull();
    expect(tiles()[0]).toHaveAccessibleName('Name P0, ID-P0');
    expect(tiles()[149]).toHaveAccessibleName('Name P149, ID-P149');
  });

  it('BM-QUEUE-27: after the window is enlarged the next batch is larger than the first', () => {
    setWindowSize(1280, 800);
    renderList(makeRows(400));
    const batch = tiles().length;

    setWindowSize(1920, 1080);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    reachSentinel();

    expect(tiles().length - batch).toBeGreaterThan(batch);
  });

  it('FR-QUEUE-019: a sentinel that is not in view loads no further tiles', () => {
    setWindowSize(1280, 800);
    renderList(makeRows(150));
    const batch = tiles().length;

    act(() => {
      globalThis.triggerIntersection(sentinel() as Element, false);
    });

    expect(tiles()).toHaveLength(batch);
  });

  it('FR-QUEUE-020: new rows reset the window to the first batch', () => {
    setWindowSize(1280, 800);
    const { rerenderWith } = renderList(makeRows(150));
    const batch = tiles().length;
    reachSentinel();
    expect(tiles()).toHaveLength(batch * 2);

    rerenderWith(makeRows(150, 'Q'));

    expect(tiles()).toHaveLength(batch);
    expect(tiles()[0]).toHaveAccessibleName('Name Q0, ID-Q0');
  });
});
