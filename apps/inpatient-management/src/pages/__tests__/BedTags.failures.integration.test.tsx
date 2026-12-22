import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BED_TAG_TEST_IDS } from '../../constants/bedTags';
import type { BedTagMap } from '../../types/bedTag';
import {
  arrangeBedTags,
  bedUrl,
  editButton,
  failure,
  LOST,
  mapOf,
  mockAssignTag,
  mockUnassignTag,
  STRICT,
  tagsRow,
  type WardTagState,
} from './bedTagFixtures';
import { renderBedPage } from './renderBedPage';

type User = ReturnType<typeof userEvent.setup>;

const mockAddNotification = jest.fn();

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
  useNotification: () => ({ addNotification: mockAddNotification }),
}));

beforeEach(() => {
  mockAddNotification.mockReset();
  mockAssignTag.mockReset();
  mockUnassignTag.mockReset();
});

describe('Bed tags when the server refuses or the data is stale (wiring)', () => {
  it('DEF-TAG-02, BM-TAG-28: after a partial failure the dialog keeps the draft and names the failed tag, one error is raised, and Update again sends ONLY the request that is still outstanding', async () => {
    const state = arrangeBedTags({ maps: [mapOf(LOST)] });
    mockUnassignTag.mockImplementation(() => {
      state.maps = [];
      return Promise.resolve();
    });
    mockAssignTag.mockRejectedValueOnce(failure(500));
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));
    await screen.findByText('Lost');

    await user.click(await editButton());
    const dialog = await screen.findByRole('dialog', { name: 'Bed Tagging' });
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
    await user.click(
      within(dialog).getByRole('button', { name: 'Remove tag Lost' }),
    );
    await user.click(
      within(
        within(dialog).getByRole('group', { name: 'Available tags' }),
      ).getByRole('button', { name: 'Strict Isolation' }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Update' }));

    expect(
      await within(dialog).findByText('Could not add tag Strict Isolation.'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Some changes were saved. Review the errors and try again.',
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText(/Could not remove tag/),
    ).not.toBeInTheDocument();
    expect(mockAddNotification).toHaveBeenCalledTimes(1);
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error' }),
    );
    await waitFor(() => expect(tagsRow()).not.toHaveTextContent('Lost'));
    expect(
      within(within(dialog).getByRole('group', { name: 'Selected tags' }))
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Remove tag Strict Isolation']);

    mockAssignTag.mockImplementation(() => {
      state.maps = [mapOf(STRICT)];
      return Promise.resolve({ uuid: 'new-map' });
    });
    await user.click(within(dialog).getByRole('button', { name: 'Update' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(mockAssignTag).toHaveBeenCalledTimes(2);
    expect(mockUnassignTag).toHaveBeenCalledTimes(1);
    expect(mockAddNotification).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'success',
        message: 'Tags Updated Successfully',
      }),
    );
    expect(tagsRow()).toHaveTextContent('Strict Isolation');
  });

  type StaleCase = {
    title: string;
    maps: BedTagMap[];
    /** The request that fails because the server already holds the result; it also moves the server state. */
    failRequest: (state: WardTagState) => void;
    /** What the user changes in the draft. */
    change: (dialog: HTMLElement, user: User) => Promise<void>;
    /** What the refetched Tags row shows once the server state is current. */
    expectRefetched: () => void;
    writes: { assign: number; unassign: number };
  };

  const staleCases: StaleCase[] = [
    {
      title:
        'BM-TAG-31: the POST fails because another user added the tag first',
      maps: [],
      failRequest: (state) =>
        mockAssignTag.mockImplementation(() => {
          state.maps = [mapOf(STRICT)];
          return Promise.reject(failure(500));
        }),
      change: (dialog, user) =>
        user.click(
          within(
            within(dialog).getByRole('group', { name: 'Available tags' }),
          ).getByRole('button', { name: 'Strict Isolation' }),
        ),
      expectRefetched: () =>
        expect(tagsRow()).toHaveTextContent('Strict Isolation'),
      writes: { assign: 1, unassign: 0 },
    },
    {
      title:
        'BM-TAG-32: the DELETE fails because the map was already voided elsewhere',
      maps: [mapOf(LOST)],
      failRequest: (state) =>
        mockUnassignTag.mockImplementation(() => {
          state.maps = [];
          return Promise.reject(failure(404));
        }),
      change: (dialog, user) =>
        user.click(
          within(dialog).getByRole('button', { name: 'Remove tag Lost' }),
        ),
      expectRefetched: () => expect(tagsRow()).not.toHaveTextContent('Lost'),
      writes: { assign: 0, unassign: 1 },
    },
  ];

  it.each(staleCases)(
    '$title: after the refetch the delta recomputes empty and Update closes the dialog with no further request',
    async ({ maps, failRequest, change, expectRefetched, writes }) => {
      const state = arrangeBedTags({ maps });
      failRequest(state);
      const user = userEvent.setup();
      renderBedPage(bedUrl(1));
      await screen.findByText('Room-1', { selector: 'dd' });

      await user.click(await editButton());
      const dialog = await screen.findByRole('dialog', { name: 'Bed Tagging' });
      await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
      await change(dialog, user);
      await user.click(within(dialog).getByRole('button', { name: 'Update' }));
      await within(dialog).findByTestId(BED_TAG_TEST_IDS.failures);
      await waitFor(expectRefetched);
      await user.click(within(dialog).getByRole('button', { name: 'Update' }));

      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
      expect(mockAssignTag).toHaveBeenCalledTimes(writes.assign);
      expect(mockUnassignTag).toHaveBeenCalledTimes(writes.unassign);
      expect(mockAddNotification).toHaveBeenCalledTimes(1);
    },
  );
});
