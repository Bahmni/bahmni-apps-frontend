import type { Meta, StoryObj } from '@storybook/react';
import React, { useState } from 'react';
import {
  ToggleButtonGroup,
  type ToggleButtonGroupProps,
} from '../ToggleButtonGroup';
import { OccupancyTile } from '../../occupancyTile/OccupancyTile';

const meta: Meta<typeof ToggleButtonGroup> = {
  title: 'Components/Common/ToggleButtonGroup',
  component: ToggleButtonGroup,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A group of toggle buttons: the pressed item is the selection (`aria-pressed`, primary kind). All text arrives as props.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof ToggleButtonGroup>;

/** Keeps the selection in state so a click moves it. */
const Controlled = ({
  initialId,
  ...props
}: Omit<ToggleButtonGroupProps, 'selectedId' | 'onSelect'> & {
  initialId: string;
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  return (
    <ToggleButtonGroup
      {...props}
      selectedId={selectedId}
      onSelect={setSelectedId}
    />
  );
};

const ITEMS = [
  { id: 'a', label: 'Emergency' },
  { id: 'b', label: 'General Ward' },
  { id: 'c', label: 'Pediatric Ward' },
];

/** One button per item; click to move the selection. */
export const Default: Story = {
  render: (args) => <Controlled {...args} initialId="b" />,
  args: { items: ITEMS, ariaLabel: 'Wards' },
};

/** Nothing is pressed until the user picks an item. */
export const NoSelection: Story = {
  args: { items: ITEMS, selectedId: null, ariaLabel: 'Wards' },
};

/** Buttons that hold a tile and carry their own accessible name; `scroll` keeps the group inside its container on narrow screens. */
export const WithTiles: Story = {
  render: (args) => <Controlled {...args} initialId="r1" />,
  args: {
    ariaLabel: 'Rooms',
    layout: 'scroll',
    items: [
      {
        id: 'r1',
        ariaLabel: 'Room-1, 5 beds, 4 available, 1 occupied',
        label: (
          <OccupancyTile
            title="Room-1"
            subtitle="5 beds"
            stats={[
              { value: 4, label: 'Available' },
              { value: 1, label: 'Occupied' },
            ]}
            meter={{ value: 1, max: 5, label: 'Room-1' }}
          />
        ),
      },
      {
        id: 'r2',
        ariaLabel: 'Room-2, 2 beds, 0 available, 2 occupied',
        label: (
          <OccupancyTile
            title="Room-2"
            subtitle="2 beds"
            stats={[
              { value: 0, label: 'Available' },
              { value: 2, label: 'Occupied' },
            ]}
            meter={{ value: 2, max: 2, label: 'Room-2' }}
          />
        ),
      },
    ],
  },
};
