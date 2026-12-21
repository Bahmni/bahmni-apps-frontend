import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { useState } from 'react';
import {
  TagPicker,
  type TagPickerItem,
  type TagPickerLabels,
} from '../TagPicker';

expect.extend(toHaveNoViolations);

const MIN_QUERY_LENGTH = 2;

const lost: TagPickerItem = { id: 'lost', label: 'Lost' };
const isolation: TagPickerItem = { id: 'isolation', label: 'Isolation' };
const strict: TagPickerItem = { id: 'strict', label: 'Strict Isolation' };
const oxygen: TagPickerItem = { id: 'oxygen', label: 'Oxygen' };
const ALL = [isolation, lost, oxygen, strict];

const labels: TagPickerLabels = {
  availableGroup: 'Available tags',
  selectedGroup: 'Selected tags',
  inputPlaceholder: 'Add a tag',
  inputLabel: 'Tag search',
  noMatches: 'No matching tags',
  removeLabel: (label) => `Remove tag ${label}`,
};

/** Plays the caller: filters the suggestions (>= 2 characters, substring, unselected) and keeps the selection. */
const Harness = ({
  initial = [],
  disabled = false,
  onAdd,
  onRemove,
}: {
  initial?: TagPickerItem[];
  disabled?: boolean;
  onAdd?: (id: string) => void;
  onRemove?: (id: string) => void;
}) => {
  const [selected, setSelected] = useState<TagPickerItem[]>(initial);
  const [query, setQuery] = useState('');
  const suggestions =
    query.length < MIN_QUERY_LENGTH
      ? []
      : ALL.filter(
          (item) =>
            !selected.some((chosen) => chosen.id === item.id) &&
            item.label.toLowerCase().includes(query.toLowerCase()),
        );
  return (
    <TagPicker
      quickItems={ALL}
      selected={selected}
      suggestions={suggestions}
      minQueryLength={MIN_QUERY_LENGTH}
      labels={labels}
      disabled={disabled}
      inputId="picker-input"
      onQueryChange={setQuery}
      onAdd={(id) => {
        onAdd?.(id);
        const item = ALL.find((candidate) => candidate.id === id);
        if (item) setSelected((current) => [...current, item]);
      }}
      onRemove={(id) => {
        onRemove?.(id);
        setSelected((current) => current.filter((item) => item.id !== id));
      }}
    />
  );
};

const input = () => screen.getByRole('combobox');
const chips = () =>
  within(screen.getByRole('group', { name: 'Selected tags' }))
    .queryAllByRole('button')
    .map((button) => button.getAttribute('aria-label'));

describe('TagPicker', () => {
  it('DEF-TAG-19, BM-TAG-41: text that is a partial match ("is") is cleared when focus leaves the input and never adds a chip', async () => {
    const onAdd = jest.fn();
    const user = userEvent.setup();
    render(<Harness onAdd={onAdd} />);

    await user.type(input(), 'is');
    expect(
      await screen.findByRole('option', { name: 'Isolation' }),
    ).toBeInTheDocument();
    await user.tab();

    expect(onAdd).not.toHaveBeenCalled();
    expect(input()).toHaveValue('');
    expect(chips()).toEqual([]);
  });

  it('BM-TAG-16: Enter on text that matches nothing adds nothing and keeps the text; leaving the field clears it', async () => {
    const onAdd = jest.fn();
    const user = userEvent.setup();
    render(<Harness onAdd={onAdd} />);

    await user.type(input(), 'xyz{Enter}');

    expect(onAdd).not.toHaveBeenCalled();
    expect(input()).toHaveValue('xyz');
    await user.tab();
    expect(input()).toHaveValue('');
    expect(chips()).toEqual([]);
  });

  it('BM-TAG-17: with the first suggestion highlighted by default, Enter (no ArrowDown) adds it and clears the input', async () => {
    const onAdd = jest.fn();
    const user = userEvent.setup();
    render(<Harness onAdd={onAdd} />);

    await user.type(input(), 'ox');
    expect(
      await screen.findByRole('option', { name: 'Oxygen' }),
    ).toBeInTheDocument();
    await user.keyboard('{Enter}');

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith('oxygen');
    expect(chips()).toEqual(['Remove tag Oxygen']);
    expect(input()).toHaveValue('');
  });

  it('FR-TAG-007: the arrow keys move the highlight (wrapping) and the input points at it, and Enter adds the highlighted option', async () => {
    const onAdd = jest.fn();
    const user = userEvent.setup();
    render(<Harness onAdd={onAdd} />);

    await user.type(input(), 'iso');
    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'Isolation',
      'Strict Isolation',
    ]);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(input()).toHaveAttribute('aria-activedescendant', options[0].id);
    await user.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('option')[1]).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(input()).toHaveAttribute('aria-activedescendant', options[1].id);
    await user.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('option')[0]).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.keyboard('{ArrowUp}{Enter}');
    expect(onAdd).toHaveBeenCalledWith('strict');
  });

  it('BM-TAG-15: choosing a suggestion with a click adds it, clears the input and closes the list', async () => {
    const onAdd = jest.fn();
    const user = userEvent.setup();
    render(<Harness onAdd={onAdd} />);

    await user.type(input(), 'str');
    await user.click(
      await screen.findByRole('option', { name: 'Strict Isolation' }),
    );

    expect(onAdd).toHaveBeenCalledWith('strict');
    expect(chips()).toEqual(['Remove tag Strict Isolation']);
    expect(input()).toHaveValue('');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('BM-TAG-18: a quick button adds its tag and is disabled once the tag is selected; the others stay enabled', async () => {
    const onAdd = jest.fn();
    const user = userEvent.setup();
    render(<Harness initial={[lost]} onAdd={onAdd} />);
    const quick = within(screen.getByRole('group', { name: 'Available tags' }));

    expect(quick.getByRole('button', { name: 'Lost' })).toBeDisabled();
    await user.click(quick.getByRole('button', { name: 'Strict Isolation' }));

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith('strict');
    expect(
      quick.getByRole('button', { name: 'Strict Isolation' }),
    ).toBeDisabled();
    expect(quick.getByRole('button', { name: 'Isolation' })).toBeEnabled();
  });

  it('BM-TAG-19: removing a chip with its remove control makes the tag suggestible again and re-enables its quick button', async () => {
    const onRemove = jest.fn();
    const user = userEvent.setup();
    render(<Harness initial={[isolation, lost]} onRemove={onRemove} />);
    const quick = within(screen.getByRole('group', { name: 'Available tags' }));
    expect(quick.getByRole('button', { name: 'Isolation' })).toBeDisabled();

    await user.click(
      screen.getByRole('button', { name: 'Remove tag Isolation' }),
    );

    expect(onRemove).toHaveBeenCalledWith('isolation');
    expect(chips()).toEqual(['Remove tag Lost']);
    expect(quick.getByRole('button', { name: 'Isolation' })).toBeEnabled();
    await user.type(input(), 'iso');
    expect(
      await screen.findByRole('option', { name: 'Isolation' }),
    ).toBeInTheDocument();
  });

  it('FR-TAG-007: Backspace on an EMPTY input removes the last chip in displayed order; with text in the input it only edits the text', async () => {
    const onRemove = jest.fn();
    const user = userEvent.setup();
    render(<Harness initial={[isolation, lost]} onRemove={onRemove} />);

    await user.type(input(), 'a{Backspace}');
    expect(onRemove).not.toHaveBeenCalled();
    expect(chips()).toEqual(['Remove tag Isolation', 'Remove tag Lost']);

    await user.keyboard('{Backspace}');
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith('lost');
    expect(chips()).toEqual(['Remove tag Isolation']);
  });

  it('FR-TAG-006: the "no matching tags" line shows only from the minimum length when nothing matches', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(input(), 'z');
    expect(screen.queryByText('No matching tags')).not.toBeInTheDocument();
    await user.type(input(), 'z');
    expect(screen.getByText('No matching tags')).toBeInTheDocument();
  });

  it('BM-TAG-07 (picker part): with autoFocus the input has focus as soon as the picker mounts', () => {
    render(
      <TagPicker
        quickItems={ALL}
        selected={[]}
        suggestions={[]}
        minQueryLength={MIN_QUERY_LENGTH}
        labels={labels}
        autoFocus
        onQueryChange={jest.fn()}
        onAdd={jest.fn()}
        onRemove={jest.fn()}
      />,
    );

    expect(input()).toHaveFocus();
  });

  it('BM-TAG-11 (picker part): inputDisabled disables only the input, so chips can still be removed', async () => {
    const onRemove = jest.fn();
    const user = userEvent.setup();
    render(
      <TagPicker
        quickItems={[]}
        selected={[lost]}
        suggestions={[]}
        minQueryLength={MIN_QUERY_LENGTH}
        labels={labels}
        inputDisabled
        onQueryChange={jest.fn()}
        onAdd={jest.fn()}
        onRemove={onRemove}
      />,
    );

    expect(input()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Remove tag Lost' }));

    expect(onRemove).toHaveBeenCalledWith('lost');
  });

  it('FR-TAG-010: disabled disables the quick buttons, the chip remove controls and the input', () => {
    render(<Harness initial={[lost]} disabled />);

    screen
      .getAllByRole('button')
      .forEach((button) => expect(button).toBeDisabled());
    expect(input()).toBeDisabled();
  });

  it('FR-TAG-018: the suggestions are a named listbox of the combobox and axe finds no violation closed or open', async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness initial={[lost]} />);

    expect(await axe(container)).toHaveNoViolations();
    await user.type(input(), 'iso');
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getAllByRole('option')).toHaveLength(2);
    expect(
      screen.getByRole('combobox', { name: 'Tag search' }),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(await axe(container)).toHaveNoViolations();
  });
});
