import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToggleButtonGroup } from '../ToggleButtonGroup';

const ITEMS = [
  { id: 'a', label: 'Alpha', testId: 'alpha-test-id' },
  { id: 'b', label: 'Beta', ariaLabel: 'Beta, second', testId: 'beta-test-id' },
];

describe('ToggleButtonGroup', () => {
  it('renders a named group with one button per item, in order, and only the selected one pressed', () => {
    render(
      <ToggleButtonGroup
        items={ITEMS}
        selectedId="b"
        onSelect={jest.fn()}
        ariaLabel="Letters"
        testId="group-test-id"
      />,
    );

    const group = screen.getByRole('group', { name: 'Letters' });
    expect(group).toBe(screen.getByTestId('group-test-id'));
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Alpha',
      'Beta',
    ]);
    expect(screen.getByTestId('alpha-test-id')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(
      screen.getByRole('button', { name: 'Beta, second' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('calls onSelect with the id of the clicked item', async () => {
    const onSelect = jest.fn();
    render(
      <ToggleButtonGroup
        items={ITEMS}
        selectedId={null}
        onSelect={onSelect}
        ariaLabel="Letters"
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Alpha' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('a');
  });

  it('presses nothing when no item is selected', () => {
    render(
      <ToggleButtonGroup
        items={ITEMS}
        selectedId={null}
        onSelect={jest.fn()}
        ariaLabel="Letters"
      />,
    );

    screen
      .getAllByRole('button')
      .forEach((button) =>
        expect(button).toHaveAttribute('aria-pressed', 'false'),
      );
  });
});
