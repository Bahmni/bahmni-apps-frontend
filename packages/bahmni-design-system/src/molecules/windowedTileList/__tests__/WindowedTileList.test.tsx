import { act, render, screen } from '@testing-library/react';
import { WindowedTileList } from '../WindowedTileList';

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

const makeItems = (count: number, prefix = 'P') =>
  Array.from({ length: count }, (_, position) => `${prefix}${position}`);

const tiles = () => screen.queryAllByRole('button');
const sentinel = () => screen.queryByTestId('sentinel');
// Installed by `setupTests.ts`: jsdom has no IntersectionObserver.
const triggerIntersection = (element: Element, isIntersecting: boolean) =>
  (
    globalThis as unknown as {
      triggerIntersection: (element: Element, isIntersecting: boolean) => void;
    }
  ).triggerIntersection(element, isIntersecting);
const reachSentinel = (isIntersecting = true) =>
  act(() => {
    triggerIntersection(sentinel() as Element, isIntersecting);
  });

const list = (items: string[], tileSize?: number) => (
  <WindowedTileList
    items={items}
    tileSize={tileSize}
    getItemKey={(item, position) => `${item}:${position}`}
    renderItem={(item) => <button type="button">{`Tile ${item}`}</button>}
    testId="grid"
    sentinelTestId="sentinel"
  />
);

afterEach(() => {
  setWindowSize(originalSize.width, originalSize.height);
});

describe('WindowedTileList', () => {
  it('renders a first batch, one more batch each time the sentinel is reached until the last item, in the given order', () => {
    setWindowSize(1280, 800);
    render(list(makeItems(150)));

    const batch = tiles().length;
    expect(batch).toBeGreaterThan(0);
    expect(batch).toBeLessThan(150);
    expect(screen.getByTestId('grid')).toBeInTheDocument();
    reachSentinel();
    expect(tiles()).toHaveLength(batch * 2);
    reachSentinel();
    expect(tiles()).toHaveLength(150);
    expect(sentinel()).toBeNull();
    expect(tiles()[0]).toHaveTextContent('Tile P0');
    expect(tiles()[149]).toHaveTextContent('Tile P149');
  });

  it('loads a larger next batch after the window is enlarged', () => {
    setWindowSize(1280, 800);
    render(list(makeItems(400)));
    const batch = tiles().length;

    setWindowSize(1920, 1080);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    reachSentinel();

    expect(tiles().length - batch).toBeGreaterThan(batch);
  });

  it('loads nothing while the sentinel is not in view', () => {
    setWindowSize(1280, 800);
    render(list(makeItems(150)));
    const batch = tiles().length;

    reachSentinel(false);

    expect(tiles()).toHaveLength(batch);
  });

  it('resets the window to the first batch when the items change', () => {
    setWindowSize(1280, 800);
    const view = render(list(makeItems(150)));
    const batch = tiles().length;
    reachSentinel();
    expect(tiles()).toHaveLength(batch * 2);

    view.rerender(list(makeItems(150, 'Q')));

    expect(tiles()).toHaveLength(batch);
    expect(tiles()[0]).toHaveTextContent('Tile Q0');
  });

  it('measures the batch in tiles of the given size', () => {
    setWindowSize(1280, 800);
    render(list(makeItems(150), 200));

    expect(tiles()).toHaveLength(13);
  });
});
