import { RefObject, useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/** Moves focus to the referenced element when the pathname changes (not on first mount), so a new page is announced. */
export const useFocusOnRouteChange = (
  ref: RefObject<HTMLElement | null>,
): void => {
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (previousPathname.current !== pathname) {
      previousPathname.current = pathname;
      ref.current?.focus();
    }
  }, [pathname, ref]);
};
