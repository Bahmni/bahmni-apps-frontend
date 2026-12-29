import { useEffect, useRef, type RefObject } from 'react';

/**
 * When the dialogs close (`isOpen` goes from true to false) focus goes to the first enabled control of the container,
 * which is Admit unless it became disabled (the patient has a bed now), else to the container itself, never to the
 * page body (R-23).
 */
export const useReturnFocus = (
  container: RefObject<HTMLElement | null>,
  isOpen: boolean,
): void => {
  const wasOpen = useRef(isOpen);

  useEffect(() => {
    if (wasOpen.current && !isOpen) {
      const root = container.current;
      const target =
        root?.querySelector<HTMLElement>('button:not(:disabled)') ?? root;
      target?.focus();
    }
    wasOpen.current = isOpen;
  }, [container, isOpen]);
};
