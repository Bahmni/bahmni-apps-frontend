import { renderHook } from '@testing-library/react';
import {
  dispatchEocUnlocked,
  EOC_UNLOCKED_EVENT,
  useSubscribeEocUnlocked,
} from '../eocUnlockedEvent';

describe('eocUnlockedEvent', () => {
  it('dispatches the EOC_UNLOCKED_EVENT on the global object', () => {
    const listener = jest.fn();
    globalThis.addEventListener(EOC_UNLOCKED_EVENT, listener);

    dispatchEocUnlocked();

    expect(listener).toHaveBeenCalledTimes(1);
    globalThis.removeEventListener(EOC_UNLOCKED_EVENT, listener);
  });

  it('calls the subscriber when the event is dispatched', () => {
    const callback = jest.fn();
    renderHook(() => useSubscribeEocUnlocked(callback));

    dispatchEocUnlocked();

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('stops calling the subscriber after unmount', () => {
    const callback = jest.fn();
    const { unmount } = renderHook(() => useSubscribeEocUnlocked(callback));

    unmount();
    dispatchEocUnlocked();

    expect(callback).not.toHaveBeenCalled();
  });
});
