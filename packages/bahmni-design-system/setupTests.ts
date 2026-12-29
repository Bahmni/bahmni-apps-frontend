import { initFontAwesome } from './src/fontawesome';

initFontAwesome();

global.ResizeObserver = class ResizeObserver {
  constructor(_callback: ResizeObserverCallback) {
    void _callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
};

global.DOMRect = class DOMRect {
  x: number;
  y: number;
  width: number;
  height: number;
  top: number;
  right: number;
  bottom: number;
  left: number;

  constructor(x = 0, y = 0, width = 0, height = 0) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.top = y;
    this.right = x + width;
    this.bottom = y + height;
    this.left = x;
  }

  toJSON() {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      top: this.top,
      right: this.right,
      bottom: this.bottom,
      left: this.left,
    };
  }
};

// jsdom has no IntersectionObserver. Tests drive windowed lists through `globalThis.triggerIntersection`.
const intersectionObservers = new Set<MockIntersectionObserver>();

class MockIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds: ReadonlyArray<number> = [];
  readonly elements = new Set<Element>();

  constructor(private readonly callback: IntersectionObserverCallback) {
    intersectionObservers.add(this);
  }

  observe(element: Element) {
    this.elements.add(element);
  }

  unobserve(element: Element) {
    this.elements.delete(element);
  }

  disconnect() {
    this.elements.clear();
    intersectionObservers.delete(this);
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  notify(element: Element, isIntersecting: boolean) {
    this.callback(
      [{ target: element, isIntersecting } as IntersectionObserverEntry],
      this,
    );
  }
}

Object.defineProperty(globalThis, 'IntersectionObserver', {
  writable: true,
  value: MockIntersectionObserver,
});

Object.defineProperty(globalThis, 'triggerIntersection', {
  writable: true,
  value: (element: Element, isIntersecting: boolean) => {
    [...intersectionObservers]
      .filter((observer) => observer.elements.has(element))
      .forEach((observer) => observer.notify(element, isIntersecting));
  },
});
