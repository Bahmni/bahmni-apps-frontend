import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { settleQueries } from '../../../__tests__/settle';
import {
  EDIT_BED_TAGS_PRIVILEGE,
  GET_BED_TAGS_PRIVILEGE,
  GET_BEDS_PRIVILEGE,
} from '../../../constants/app';
import { buildBedsPath } from '../../../constants/routes';
import { toAppPath } from '../../../domain/navigation';
import {
  mockPrivileges,
  SCOPE,
} from '../../../pages/__tests__/bedPageServices';
import {
  arrangeBedTags,
  bedUrl,
  mockGetBedTags,
  privileges,
} from '../../../pages/__tests__/bedTagFixtures';
import { renderBedPage } from '../../../pages/__tests__/renderBedPage';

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

/** The tooltip of the Edit control is open while its popover container carries Carbon's open class. */
const tooltipIsOpen = (): boolean =>
  screen
    .queryByRole('tooltip')
    ?.closest('.cds--popover-container')
    ?.classList.contains('cds--popover--open') ?? false;

const editButton = () =>
  screen.queryByRole('button', { name: /Edit tags for bed/ });

describe('EditBedTags (the editTagsAction node of the Bed Details panel)', () => {
  beforeEach(() => {
    arrangeBedTags();
  });

  it('BM-TAG-01: with Edit Bed Tags on the bed route an enabled "Edit" control sits in the Tags row', async () => {
    renderBedPage(bedUrl(1));

    const edit = await screen.findByRole('button', {
      name: 'Edit tags for bed G1',
    });

    expect(edit).toBeEnabled();
    expect(edit).toHaveTextContent('Edit');
    expect(edit.closest('dd')?.previousElementSibling).toHaveTextContent(
      'Tags:',
    );
  });

  it.each([
    ['the beds route without a bed', toAppPath(buildBedsPath()) + SCOPE],
    ['a bed that is not in the displayed room', bedUrl(99)],
  ])('BM-TAG-04: %s has no Edit control', async (_name, url) => {
    const { client } = renderBedPage(url);

    await screen.findByText('Tags:');
    await settleQueries(client);

    expect(editButton()).not.toBeInTheDocument();
  });

  it('BM-TAG-05: while the privileges are still null nothing is shown and no alert either; the control appears when they arrive', async () => {
    mockPrivileges.mockReturnValue({ userPrivileges: null });
    const probe = renderBedPage(bedUrl(1));

    await screen.findByText('Room-1', { selector: 'dd' });
    await settleQueries(probe.client);
    expect(editButton()).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    mockPrivileges.mockReturnValue(privileges(EDIT_BED_TAGS_PRIVILEGE));
    await act(async () => probe.navigate(`${bedUrl(1)}&render=1`));

    expect(
      await screen.findByRole('button', { name: /Edit tags for bed G1/ }),
    ).toBeInTheDocument();
  });

  it('BM-TAG-38: an OCCUPIED bed on the bed route shows Edit and it opens the dialog', async () => {
    const user = userEvent.setup();
    const { client } = renderBedPage(bedUrl(2));

    await user.click(
      await screen.findByRole('button', { name: 'Edit tags for bed G2' }),
    );

    expect(
      await screen.findByRole('dialog', { name: 'Bed Tagging' }),
    ).toBeInTheDocument();
    await settleQueries(client);
  });

  it('DEF-TAG-16, BM-TAG-50: Edit is a real button reached with Tab and activated with Enter and with Space', async () => {
    const user = userEvent.setup();
    const { client } = renderBedPage(bedUrl(1));
    const edit = await screen.findByRole('button', {
      name: 'Edit tags for bed G1',
    });
    expect(edit.tagName).toBe('BUTTON');

    for (let step = 0; step < 100 && document.activeElement !== edit; step++) {
      await user.tab();
    }
    expect(edit).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(
      await screen.findByRole('dialog', { name: 'Bed Tagging' }),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.keyboard(' ');
    expect(
      await screen.findByRole('dialog', { name: 'Bed Tagging' }),
    ).toBeInTheDocument();
    await settleQueries(client);
  });

  it.each([
    ['matrix row 2: Edit Bed Tags only', [EDIT_BED_TAGS_PRIVILEGE]],
    [
      'matrix row 3: Edit Bed Tags + Get Bed Tags, no Get Beds',
      [EDIT_BED_TAGS_PRIVILEGE, GET_BED_TAGS_PRIVILEGE],
    ],
    [
      'Edit Bed Tags + Get Beds, no Get Bed Tags',
      [EDIT_BED_TAGS_PRIVILEGE, GET_BEDS_PRIVILEGE],
    ],
  ])(
    'DEF-TAG-12, BM-TAG-46: %s: Edit is visible and aria-disabled, stays focusable with its reason shown on focus, and activating it opens nothing',
    async (_row, granted) => {
      mockPrivileges.mockReturnValue(privileges(...granted));
      const user = userEvent.setup();
      const { client } = renderBedPage(bedUrl(1));
      const edit = await screen.findByRole('button', {
        name: 'Edit tags for bed G1',
      });
      const reason =
        'You need the privileges to view and edit bed tags (Edit Bed Tags, Get Bed Tags, Get Beds).';

      expect(edit).toHaveAttribute('aria-disabled', 'true');
      expect(edit).toHaveAccessibleDescription(reason);
      // A natively disabled button could not take focus: reaching it by keyboard is what shows the reason.
      act(() => edit.focus());
      expect(edit).toHaveFocus();
      await waitFor(() => expect(tooltipIsOpen()).toBe(true));
      expect(screen.getByRole('tooltip')).toHaveTextContent(reason);

      await user.click(edit);
      await user.keyboard('{Enter}');
      await user.keyboard(' ');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(mockGetBedTags).not.toHaveBeenCalled();
      await settleQueries(client);
    },
  );

  it('BM-TAG-46: with all three privileges (matrix row 4) Edit is enabled and has no disabled reason', async () => {
    const { client } = renderBedPage(bedUrl(1));

    const edit = await screen.findByRole('button', {
      name: 'Edit tags for bed G1',
    });

    expect(edit).not.toHaveAttribute('aria-disabled', 'true');
    expect(edit).not.toHaveAccessibleDescription(/You need the privileges/);
    await settleQueries(client);
  });
});
