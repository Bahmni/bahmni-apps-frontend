import { render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { useReturnFocus } from '../useReturnFocus';

const Panel = ({
  isOpen,
  firstDisabled = false,
  secondDisabled = false,
}: {
  isOpen: boolean;
  firstDisabled?: boolean;
  secondDisabled?: boolean;
}) => {
  const container = useRef<HTMLDivElement>(null);
  useReturnFocus(container, isOpen);
  return (
    <div ref={container} tabIndex={-1} data-testid="panel">
      <button disabled={firstDisabled}>First</button>
      <button disabled={secondDisabled}>Second</button>
    </div>
  );
};

describe('useReturnFocus', () => {
  it('R-23: when it closes, focus goes to the first enabled button of the container', () => {
    const { rerender } = render(<Panel isOpen firstDisabled />);
    expect(document.body).toHaveFocus();

    rerender(<Panel isOpen={false} firstDisabled />);

    expect(screen.getByRole('button', { name: 'Second' })).toHaveFocus();
  });

  it('R-23: with no enabled button the container itself gets focus, never the page body', () => {
    const { rerender } = render(<Panel isOpen firstDisabled secondDisabled />);

    rerender(<Panel isOpen={false} firstDisabled secondDisabled />);

    expect(screen.getByTestId('panel')).toHaveFocus();
  });

  it('does not move focus while it stays closed', () => {
    const { rerender } = render(<Panel isOpen={false} />);

    rerender(<Panel isOpen={false} firstDisabled />);

    expect(document.body).toHaveFocus();
  });
});
