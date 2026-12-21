import type { Meta, StoryObj } from '@storybook/react';
import { WindowedTileList } from '../WindowedTileList';

interface Item {
  id: string;
  title: string;
}

const items: Item[] = Array.from({ length: 300 }, (_, position) => ({
  id: `item-${position}`,
  title: `Item ${position + 1}`,
}));

const meta: Meta<typeof WindowedTileList<Item>> = {
  title: 'Components/Common/WindowedTileList',
  component: WindowedTileList<Item>,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A grid of tiles rendered in batches while the user scrolls: a first batch sized to the window and one more each time the sentinel below the grid comes into view. The tile content comes from `renderItem`; the list knows nothing about what it shows.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof WindowedTileList<Item>>;

/** 300 plain tiles; scroll down to load the next batches. */
export const Default: Story = {
  args: {
    items,
    getItemKey: (item) => item.id,
    renderItem: (item) => <button type="button">{item.title}</button>,
  },
};
