import type { Meta, StoryObj } from '@storybook/react';
import { OccupancyTile } from '../OccupancyTile';

const meta: Meta<typeof OccupancyTile> = {
  title: 'Components/Common/OccupancyTile',
  component: OccupancyTile,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Content of a selectable occupancy tile (use it as the label of a `ToggleButtonGroup` item): title, subtitle, numbers with their words and an optional decorative meter. All text arrives as props.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof OccupancyTile>;

/** Title, size, two counted stats and the meter. */
export const Default: Story = {
  args: {
    title: 'Room-1',
    subtitle: '5 beds',
    stats: [
      { value: 4, label: 'Available' },
      { value: 1, label: 'Occupied' },
    ],
    meter: { value: 1, max: 5, label: 'Room-1' },
  },
};

/** Without a meter, for an empty room. */
export const WithoutMeter: Story = {
  args: {
    title: 'Room-Empty',
    subtitle: '0 beds',
    stats: [
      { value: 0, label: 'Available' },
      { value: 0, label: 'Occupied' },
    ],
  },
};
