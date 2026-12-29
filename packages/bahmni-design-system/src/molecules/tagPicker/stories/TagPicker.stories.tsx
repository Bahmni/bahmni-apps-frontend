import type { Meta, StoryObj } from '@storybook/react';
import React, { useState } from 'react';
import { TagPicker, type TagPickerItem, type TagPickerLabels } from '..';

const ITEMS: TagPickerItem[] = [
  { id: 'icu', label: 'ICU' },
  { id: 'isolation', label: 'Isolation' },
  { id: 'lost', label: 'Lost' },
  { id: 'oxygen', label: 'Oxygen' },
  { id: 'strict', label: 'Strict Isolation' },
];

const LABELS: TagPickerLabels = {
  availableGroup: 'Available tags',
  selectedGroup: 'Selected tags',
  inputPlaceholder: 'Add a tag',
  inputLabel: 'Tag search',
  noMatches: 'No matching tags',
  removeLabel: (label) => `Remove tag ${label}`,
};

const MIN_QUERY_LENGTH = 2;

/** Plays the caller: it filters the suggestions (two characters, substring, unselected) and keeps the selection. */
const Playground = ({
  initial,
  disabled,
}: {
  initial: TagPickerItem[];
  disabled?: boolean;
}) => {
  const [selected, setSelected] = useState(initial);
  const [query, setQuery] = useState('');
  const suggestions =
    query.length < MIN_QUERY_LENGTH
      ? []
      : ITEMS.filter(
          (item) =>
            !selected.some((chosen) => chosen.id === item.id) &&
            item.label.toLowerCase().includes(query.toLowerCase()),
        );
  return (
    <TagPicker
      quickItems={ITEMS}
      selected={selected}
      suggestions={suggestions}
      minQueryLength={MIN_QUERY_LENGTH}
      labels={LABELS}
      disabled={disabled}
      onQueryChange={setQuery}
      onAdd={(id) => {
        const item = ITEMS.find((candidate) => candidate.id === id);
        if (item) setSelected((current) => [...current, item]);
      }}
      onRemove={(id) =>
        setSelected((current) => current.filter((item) => item.id !== id))
      }
    />
  );
};

const meta: Meta<typeof Playground> = {
  title: 'Components/Common/TagPicker',
  component: Playground,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Quick buttons, removable chips and a type-ahead to pick items from a list. Only a suggestion or a button adds an item: the first suggestion is highlighted and Enter adds it, text that matches nothing adds nothing, and uncommitted text is cleared when focus leaves the input. All text arrives as props; the caller filters the suggestions.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof Playground>;

/** Nothing selected yet: type two letters, for example "is", then press Enter. */
export const Default: Story = { args: { initial: [] } };

/** Selected items are chips and their quick buttons are disabled. */
export const WithSelectedTags: Story = {
  args: { initial: [ITEMS[1], ITEMS[2]] },
};

/** While an update runs every control is disabled. */
export const Disabled: Story = {
  args: { initial: [ITEMS[2]], disabled: true },
};
