import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { Button } from '../../button';
import { Tooltip } from '../index';

expect.extend(toHaveNoViolations);

const DESCRIPTION = 'You need more privileges';

const renderTooltip = () =>
  render(
    <>
      <Tooltip description={DESCRIPTION} testId="tooltip-test-id">
        <Button aria-disabled="true" kind="ghost" size="sm">
          Edit
        </Button>
      </Tooltip>
    </>,
  );

const isOpen = () =>
  screen
    .getByTestId('tooltip-test-id')
    .classList.contains('cds--popover--open');

describe('Tooltip', () => {
  it("FR-TAG-021: the description is the trigger's accessible description and the trigger keeps its own name", () => {
    renderTooltip();

    const trigger = screen.getByRole('button', { name: 'Edit' });

    expect(trigger).toHaveAccessibleDescription(DESCRIPTION);
  });

  it('FR-TAG-018: axe finds no violation closed or open', async () => {
    const user = userEvent.setup();
    const { container } = renderTooltip();

    expect(await axe(container)).toHaveNoViolations();
    await user.tab();
    await waitFor(() => expect(isOpen()).toBe(true));
    expect(await axe(container)).toHaveNoViolations();
  });
});
