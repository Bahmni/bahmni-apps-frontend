import type { Meta, StoryObj } from '@storybook/react';
import { Legend } from '../Legend';

const meta: Meta<typeof Legend> = {
  title: 'Components/Common/Legend',
  component: Legend,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A list of decorative colour swatches, each with a caption. Swatches are hidden from assistive technology; all text arrives as props, and a custom colour is sanitised before it reaches a style.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof Legend>;

/** The four built-in swatch looks. */
export const Default: Story = {
  args: {
    ariaLabel: 'Legend',
    items: [
      { id: 'available', label: 'Available', variant: 'outlined' },
      { id: 'occupied', label: 'Occupied', variant: 'filled' },
      { id: 'selected', label: 'Selected', variant: 'emphasized' },
      { id: 'current', label: 'Current', variant: 'dashed' },
    ],
  },
};

/** Swatches filled with configured colours next to a built-in look. */
export const WithCustomColors: Story = {
  args: {
    ariaLabel: 'Legend',
    items: [
      { id: 'available', label: 'Available', variant: 'outlined' },
      { id: 'lost', label: 'Lost', variant: 'color', color: '#ff0000' },
      { id: 'isolation', label: 'Isolation', variant: 'color', color: 'teal' },
      {
        id: 'unsafe',
        label: 'Unsafe colour ignored',
        variant: 'color',
        color: 'red;background:url(x)',
      },
    ],
  },
};
