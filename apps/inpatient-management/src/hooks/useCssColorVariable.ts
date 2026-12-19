import { useEffect, type RefObject } from 'react';

/**
 * Sets a configured colour as a CSS custom property on the element behind `ref` (FR-BED-021). The only inline style
 * of the app, an accepted AD-07 exception: configured colours are unbounded, so they cannot be pre-built CSS, and the
 * caller passes only colours that went through `sanitizeCssColor`. `null` removes the property.
 */
export const useCssColorVariable = (
  ref: RefObject<HTMLElement | null>,
  name: `--${string}`,
  color: string | null,
): void => {
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    if (color === null) {
      element.style.removeProperty(name);
    } else {
      element.style.setProperty(name, color);
    }
    return () => {
      element.style.removeProperty(name);
    };
  }, [ref, name, color]);
};
