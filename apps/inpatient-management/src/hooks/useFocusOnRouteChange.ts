import { RefObject, useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { getSelectedTabId, toRoutePath } from '../domain/navigation';

/**
 * Moves focus to the referenced element when the page SECTION changes (Patient Queues <-> Bed Management; not on
 * first mount), so a new page is announced. A path change inside a section (selecting a bed changes `/beds` to
 * `/beds/bed/4`) keeps the focus where the user is.
 */
export const useFocusOnRouteChange = (
  ref: RefObject<HTMLElement | null>,
): void => {
  const { pathname } = useLocation();
  const section = getSelectedTabId(toRoutePath(pathname));
  const previousSection = useRef(section);

  useEffect(() => {
    if (previousSection.current !== section) {
      previousSection.current = section;
      ref.current?.focus();
    }
  }, [section, ref]);
};
