import { useEffect, type RefObject } from 'react';

/**
 * Sets a colour as a CSS custom property on the element behind `ref`, for colours that come from configuration and so
 * cannot be pre-built CSS. Pass only colours that went through `sanitizeCssColor`. `null` removes the property, and so
 * does unmounting.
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
