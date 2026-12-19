import { render } from '@testing-library/react';
import { useRef } from 'react';
import { useCssColorVariable } from '../useCssColorVariable';

const Swatch = ({ color }: { color: string | null }) => {
  const ref = useRef<HTMLDivElement>(null);
  useCssColorVariable(ref, '--bed-tag-color', color);
  return <div ref={ref} data-testid="swatch" />;
};

describe('useCssColorVariable', () => {
  it('FR-BED-021: sets the custom property on the element for a colour and removes it for null and on unmount', () => {
    const { getByTestId, rerender, unmount } = render(
      <Swatch color="#ff0000" />,
    );
    const element = getByTestId('swatch');

    expect(element.style.getPropertyValue('--bed-tag-color')).toBe('#ff0000');

    rerender(<Swatch color="#003366" />);
    expect(element.style.getPropertyValue('--bed-tag-color')).toBe('#003366');

    rerender(<Swatch color={null} />);
    expect(element.style.getPropertyValue('--bed-tag-color')).toBe('');

    rerender(<Swatch color="#ff0000" />);
    unmount();
    expect(element.style.getPropertyValue('--bed-tag-color')).toBe('');
  });

  it('does nothing when the ref is not attached to an element', () => {
    const Detached = () => {
      const ref = useRef<HTMLDivElement>(null);
      useCssColorVariable(ref, '--bed-tag-color', '#ff0000');
      return <div data-testid="other" />;
    };
    const { getByTestId } = render(<Detached />);

    expect(getByTestId('other').style.getPropertyValue('--bed-tag-color')).toBe(
      '',
    );
  });
});
