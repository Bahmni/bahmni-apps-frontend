import { act, renderHook } from '@testing-library/react';
import { useMediaQuery } from '../useMediaQuery';

describe('useMediaQuery', () => {
  const original = window.matchMedia;
  afterEach(() => {
    window.matchMedia = original;
  });

  it('BM-BED-45: follows the media query and updates when it changes', () => {
    let matches = false;
    let notify = () => undefined as void;
    window.matchMedia = jest.fn().mockImplementation(() => ({
      get matches() {
        return matches;
      },
      addEventListener: (_: string, listener: () => void) => {
        notify = listener;
      },
      removeEventListener: jest.fn(),
    })) as unknown as typeof window.matchMedia;

    const { result } = renderHook(() => useMediaQuery('(max-width: 10px)'));
    expect(result.current).toBe(false);

    matches = true;
    act(() => notify());
    expect(result.current).toBe(true);
  });

  it('is false in a browser without matchMedia', () => {
    // @ts-expect-error - simulating an environment without the API
    window.matchMedia = undefined;
    const { result } = renderHook(() => useMediaQuery('(max-width: 10px)'));
    expect(result.current).toBe(false);
  });
});
