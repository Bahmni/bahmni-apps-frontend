import { useEffect } from 'react';

export const EOC_UNLOCKED_EVENT = 'eocUnlocked';

export const dispatchEocUnlocked = (): void => {
  globalThis.dispatchEvent(new CustomEvent(EOC_UNLOCKED_EVENT));
};

export const useSubscribeEocUnlocked = (callback: () => void) => {
  useEffect(() => {
    const handler = () => callback();

    globalThis.addEventListener(EOC_UNLOCKED_EVENT, handler);
    return () => globalThis.removeEventListener(EOC_UNLOCKED_EVENT, handler);
  }, [callback]);
};
