// Lives here, not in a component folder, on purpose: it runs axe on the bed-tags flow across the details panel's
// Edit control and the Bed Tagging dialog (`EditBedTags` + `BedTagsDialog`) rendered through the whole bed page.
// No single component folder owns it; see `README.md` in this folder. Do not copy it into the component folders.
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { EDIT_BED_TAGS_PRIVILEGE } from '../../constants/app';
import { mockPrivileges } from '../../pages/__tests__/bedPageServices';
import {
  arrangeBedTags,
  bedUrl,
  failure,
  LOST,
  mapOf,
  mockAssignTag,
  mockGetBedTags,
  mockUnassignTag,
  privileges,
  tagsRow,
} from '../../pages/__tests__/bedTagFixtures';
import { renderBedPage } from '../../pages/__tests__/renderBedPage';
import {
  openDialog,
  quick,
} from '../BedTagsDialog/__tests__/dialogTestHelpers';

expect.extend(toHaveNoViolations);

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

type User = ReturnType<typeof userEvent.setup>;

// `region` is off: the dialog is rendered outside the app shell, whose landmarks the real page provides.
const axeResults = (node: HTMLElement) =>
  axe(node, { rules: { region: { enabled: false } } });

/** Opens the dialog in one of its states and returns it. */
interface DialogState {
  title: string;
  prepare: (user: User) => Promise<HTMLElement>;
}

const withTag = async (user: User, dialog: HTMLElement) => {
  await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
  await user.click(
    quick(dialog).getByRole('button', { name: 'Strict Isolation' }),
  );
  return dialog;
};

const dialogStates: DialogState[] = [
  {
    title: 'loading',
    prepare: async (user) => {
      arrangeBedTags();
      mockGetBedTags.mockReturnValue(new Promise(() => undefined));
      renderBedPage(bedUrl(1));
      const dialog = await openDialog(user);
      await within(dialog).findByText('Loading tags...');
      return dialog;
    },
  },
  {
    title: 'ready, with a tag selected',
    prepare: async (user) => {
      arrangeBedTags({ maps: [mapOf(LOST)] });
      renderBedPage(bedUrl(1));
      const dialog = await openDialog(user);
      await user.click(
        quick(dialog).getByRole('button', { name: 'Isolation' }),
      );
      return dialog;
    },
  },
  {
    title: 'load error with Retry',
    prepare: async (user) => {
      arrangeBedTags();
      mockGetBedTags.mockRejectedValue(failure(403));
      renderBedPage(bedUrl(1));
      const dialog = await openDialog(user);
      await within(dialog).findByText('Could not load bed tags.');
      return dialog;
    },
  },
  {
    title: 'no tags configured',
    prepare: async (user) => {
      arrangeBedTags({ tags: [] });
      renderBedPage(bedUrl(1));
      const dialog = await openDialog(user);
      await within(dialog).findByText('No bed tags have been configured.');
      return dialog;
    },
  },
  {
    title: 'updating',
    prepare: async (user) => {
      arrangeBedTags();
      mockAssignTag.mockReturnValue(new Promise(() => undefined));
      renderBedPage(bedUrl(1));
      const dialog = await withTag(user, await openDialog(user));
      await user.click(within(dialog).getByRole('button', { name: 'Update' }));
      await within(dialog).findByText('Updating tags...');
      return dialog;
    },
  },
  {
    title: 'partial failure',
    prepare: async (user) => {
      arrangeBedTags({ maps: [mapOf(LOST)] });
      mockUnassignTag.mockResolvedValue(undefined);
      mockAssignTag.mockRejectedValue(failure(500));
      renderBedPage(bedUrl(1));
      const dialog = await withTag(user, await openDialog(user));
      // Removing Lost succeeds while adding Strict Isolation fails: some changes saved, some not.
      await user.click(
        within(dialog).getByRole('button', { name: 'Remove tag Lost' }),
      );
      await user.click(within(dialog).getByRole('button', { name: 'Update' }));
      await within(dialog).findByText('Could not add tag Strict Isolation.');
      await within(dialog).findByText(
        'Some changes were saved. Review the errors and try again.',
      );
      return dialog;
    },
  },
];

describe('bed tags: accessibility', () => {
  it.each(dialogStates)(
    'BM-TAG-37: the Bed Tagging dialog has no axe violation: $title',
    async ({ prepare }) => {
      const dialog = await prepare(userEvent.setup());

      expect(await axeResults(dialog)).toHaveNoViolations();
    },
  );

  it('BM-TAG-37: the Edit control has no axe violation when it is enabled', async () => {
    arrangeBedTags({ maps: [mapOf(LOST)] });
    renderBedPage(bedUrl(1));
    await screen.findByRole('button', { name: 'Edit tags for bed G1' });

    expect(await axeResults(tagsRow())).toHaveNoViolations();
  });

  it('BM-TAG-37: the Edit control has no axe violation when it is unavailable and its tooltip is open', async () => {
    arrangeBedTags({ maps: [mapOf(LOST)] });
    mockPrivileges.mockReturnValue(privileges(EDIT_BED_TAGS_PRIVILEGE));
    renderBedPage(bedUrl(1));
    const edit = await screen.findByRole('button', {
      name: 'Edit tags for bed G1',
    });
    act(() => edit.focus());
    await waitFor(() =>
      expect(screen.getByRole('tooltip')).toBeInTheDocument(),
    );

    expect(await axeResults(tagsRow())).toHaveNoViolations();
  });
});
