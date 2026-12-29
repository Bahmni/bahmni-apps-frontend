import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { queryClientConfig } from '../../../config/tanstackQuery';
import {
  arrangeBedTags,
  bedUrl,
  LOST,
  mapOf,
  mockAssignTag,
  mockGetBedTags,
  mockUnassignTag,
} from '../../../pages/__tests__/bedTagFixtures';
import { renderBedPage } from '../../../pages/__tests__/renderBedPage';
import { chipNames, editButton, openDialog, quick } from './dialogTestHelpers';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
  getSqlSearchRows: jest.fn(),
  getBedTags: jest.fn(),
  assignBedTag: jest.fn(),
  unassignBedTag: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
  useNotification: () => ({ addNotification: jest.fn() }),
}));

beforeEach(() => {
  mockAssignTag.mockReset();
  mockUnassignTag.mockReset();
});

describe('BedTagsDialog: leaving without saving', () => {
  it.each(['Cancel', 'Close', 'Escape'])(
    'BM-TAG-33: %s closes the dialog with no request and focus returns to Edit',
    async (how) => {
      arrangeBedTags();
      const user = userEvent.setup();
      renderBedPage(bedUrl(1));

      const dialog = await openDialog(user);
      await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
      if (how === 'Escape') await user.keyboard('{Escape}');
      else await user.click(within(dialog).getByRole('button', { name: how }));

      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
      expect(mockAssignTag).not.toHaveBeenCalled();
      expect(mockUnassignTag).not.toHaveBeenCalled();
      await waitFor(async () => expect(await editButton()).toHaveFocus());
    },
  );

  it('BM-TAG-33: a click outside the dialog does not close it', async () => {
    arrangeBedTags();
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
    await user.click(dialog.parentElement as HTMLElement);

    expect(
      screen.getByRole('dialog', { name: 'Bed Tagging' }),
    ).toBeInTheDocument();
  });

  it('BM-TAG-34: re-opening after Cancel shows the server state again, from the cached tag list', async () => {
    arrangeBedTags({ maps: [mapOf(LOST)] });
    const user = userEvent.setup();
    // The app's own cache defaults: the tag list stays fresh for 5 minutes (FR-TAG-003).
    renderBedPage(bedUrl(1), {
      queryConfig: {
        defaultOptions: {
          queries: {
            ...queryClientConfig.defaultOptions?.queries,
            retry: false,
          },
        },
      },
    });

    let dialog = await openDialog(user);
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
    await user.click(
      quick(dialog).getByRole('button', { name: 'Strict Isolation' }),
    );
    expect(chipNames(dialog)).toEqual([
      'Remove tag Lost',
      'Remove tag Strict Isolation',
    ]);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    dialog = await openDialog(user);
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');

    expect(chipNames(dialog)).toEqual(['Remove tag Lost']);
    expect(mockGetBedTags).toHaveBeenCalledTimes(1);
  });
});
