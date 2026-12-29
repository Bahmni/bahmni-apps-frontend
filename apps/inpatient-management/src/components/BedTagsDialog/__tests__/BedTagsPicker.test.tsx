import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { BedTag } from '../../../types/bedTag';
import { BedTagsPicker } from '../BedTagsPicker';

const tag = (id: number, name: string): BedTag => ({
  id,
  uuid: `tag-${id}`,
  name,
});
const OXYGEN = tag(2, 'Oxygen');
const ISOLATION = tag(1, 'Isolation');
const LOST = tag(3, 'Lost');

const renderPicker = (
  overrides: Partial<React.ComponentProps<typeof BedTagsPicker>> = {},
) => {
  const props: React.ComponentProps<typeof BedTagsPicker> = {
    tags: [OXYGEN, LOST, ISOLATION],
    draft: [],
    disabled: false,
    onAdd: jest.fn(),
    onRemove: jest.fn(),
    ...overrides,
  };
  render(<BedTagsPicker {...props} />);
  return props;
};

const available = () =>
  within(screen.getByRole('group', { name: 'Available tags' }));
const selected = () =>
  within(screen.getByRole('group', { name: 'Selected tags' }));

describe('BedTagsPicker', () => {
  it('lists every tag of the master data as a quick button, sorted by name, and has no type-ahead input', () => {
    renderPicker();

    expect(
      available()
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Isolation', 'Lost', 'Oxygen']);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByTestId('bed-tags-tag-picker-test-id')).toBeVisible();
  });

  it('BM-TAG-18: a quick button adds that tag (the tag object, not its id)', async () => {
    const props = renderPicker();

    await userEvent.click(available().getByRole('button', { name: 'Oxygen' }));

    expect(props.onAdd).toHaveBeenCalledTimes(1);
    expect(props.onAdd).toHaveBeenCalledWith(OXYGEN);
  });

  it('BM-TAG-08, BM-TAG-19: the draft shows as chips sorted by name; a chip remove button removes that tag', async () => {
    const props = renderPicker({ draft: [OXYGEN, ISOLATION] });

    expect(selected().getByText('Isolation')).toBeVisible();
    expect(selected().getByText('Oxygen')).toBeVisible();

    await userEvent.click(
      selected().getByRole('button', { name: 'Remove tag Oxygen' }),
    );

    expect(props.onRemove).toHaveBeenCalledTimes(1);
    expect(props.onRemove).toHaveBeenCalledWith(OXYGEN);
  });

  it('BM-TAG-08, BM-TAG-18: a tag already in the draft cannot be added twice (its quick button is disabled)', () => {
    renderPicker({ draft: [LOST] });

    expect(available().getByRole('button', { name: 'Lost' })).toBeDisabled();
    expect(available().getByRole('button', { name: 'Oxygen' })).toBeEnabled();
  });

  it('while the update runs (disabled) every quick button and chip control is disabled', () => {
    renderPicker({ draft: [LOST], disabled: true });

    available()
      .getAllByRole('button')
      .forEach((button) => expect(button).toBeDisabled());
    expect(
      selected().getByRole('button', { name: 'Remove tag Lost' }),
    ).toBeDisabled();
  });

  it('with no tags in the master data the available group has no button', () => {
    renderPicker({ tags: [] });

    expect(
      screen.queryByRole('group', { name: 'Available tags' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Selected tags' }),
    ).toBeInTheDocument();
  });
});
