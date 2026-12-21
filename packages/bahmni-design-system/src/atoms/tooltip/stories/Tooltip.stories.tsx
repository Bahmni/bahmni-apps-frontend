import type { Meta, StoryObj } from '@storybook/react';
import { Button } from '../../button';
import { Tooltip } from '../index';

const meta: Meta<typeof Tooltip> = {
  title: 'Components/Atoms/Tooltip',
  component: Tooltip,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A hover and keyboard-focus tooltip around one trigger. The text is passed as `description`, so the trigger keeps its own accessible name. To explain why a button cannot be used, give the button `aria-disabled="true"` instead of the native `disabled` attribute: a natively disabled button is neither focusable nor reachable by keyboard, so its reason could never be read.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof Tooltip>;

/** A button that cannot be used yet: it stays focusable and explains why on hover and on focus. */
export const OnDisabledButton: Story = {
  args: {
    description: 'You need the privileges to view and edit bed tags.',
    align: 'bottom',
  },
  render: (args) => (
    <Tooltip {...args}>
      <Button aria-disabled="true" kind="ghost" size="sm">
        Edit
      </Button>
    </Tooltip>
  ),
};

/** A tooltip on a button that works. */
export const OnEnabledButton: Story = {
  args: { description: 'Opens the editor.' },
  render: (args) => (
    <Tooltip {...args}>
      <Button kind="tertiary" size="sm">
        Edit
      </Button>
    </Tooltip>
  ),
};
