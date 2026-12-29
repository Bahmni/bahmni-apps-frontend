import type { Meta, StoryObj } from '@storybook/react';
import { StatSummary } from '../StatSummary';

const meta: Meta<typeof StatSummary> = {
  title: 'Components/Common/StatSummary',
  component: StatSummary,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A non-interactive tile with a headline figure and further figures. Numbers and words are separate texts. All text arrives as props.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof StatSummary>;

/** One headline figure and two further figures. */
export const Default: Story = {
  args: {
    ariaLabel: 'Ward totals',
    headline: { label: 'Total Beds', value: 12 },
    stats: [
      { value: 9, label: 'Available' },
      { value: 3, label: 'Occupied' },
    ],
  },
};

/** Only the headline figure. */
export const HeadlineOnly: Story = {
  args: {
    ariaLabel: 'Ward totals',
    headline: { label: 'Total Beds', value: 0 },
    stats: [],
  },
};
