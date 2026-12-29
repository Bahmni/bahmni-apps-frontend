import {
  screen,
  within,
  type BoundFunctions,
  type queries,
} from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { editButton } from '../../../pages/__tests__/bedTagFixtures';

export { editButton };

/** Presses Edit and returns the "Bed Tagging" dialog. */
export const openDialog = async (
  user: ReturnType<typeof userEvent.setup>,
): Promise<HTMLElement> => {
  await user.click(await editButton());
  return screen.findByRole('dialog', { name: 'Bed Tagging' });
};

/** Accessible names of the remove controls of the chips, in displayed order. */
export const chipNames = (dialog: HTMLElement): Array<string | null> =>
  within(within(dialog).getByRole('group', { name: 'Selected tags' }))
    .queryAllByRole('button')
    .map((button) => button.getAttribute('aria-label'));

/** The quick buttons of the dialog. */
export const quick = (dialog: HTMLElement): BoundFunctions<typeof queries> =>
  within(within(dialog).getByRole('group', { name: 'Available tags' }));
