import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { settleQueries } from '../../../__tests__/settle';
import { mockDetail } from '../../../pages/__tests__/bedPageServices';
import {
  arrangeBedTags,
  bedUrl,
  ISOLATION,
  LOST,
  mapOf,
  mockAssignTag,
  mockGetBedTags,
  mockUnassignTag,
  OXYGEN,
  STRICT,
} from '../../../pages/__tests__/bedTagFixtures';
import { renderBedPage } from '../../../pages/__tests__/renderBedPage';
import type { BedTag } from '../../../types/bedTag';
import { chipNames, editButton, openDialog, quick } from './dialogTestHelpers';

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

describe('BedTagsDialog', () => {
  it('BM-TAG-07: opening shows the context line, the quick buttons and the action buttons, focus is on the first quick button, and the only request is GET bedTag', async () => {
    arrangeBedTags();
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);

    expect(within(dialog).getByText('Bed# G1')).toBeInTheDocument();
    expect(within(dialog).getByText('Location: Room-1')).toBeInTheDocument();
    expect(within(dialog).getByText('Dept: General Ward')).toBeInTheDocument();
    expect(
      await within(dialog).findByTestId('bed-tags-tag-picker-test-id'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Update' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(dialog).getByRole('button', { name: 'Isolation' }),
      ).toHaveFocus(),
    );
    expect(within(dialog).queryByRole('textbox')).toBeNull();
    expect(mockGetBedTags).toHaveBeenCalledTimes(1);
    expect(mockAssignTag).not.toHaveBeenCalled();
    expect(mockUnassignTag).not.toHaveBeenCalled();
  });

  it("BM-TAG-08, FR-TAG-005: the bed's tags are chips sorted by name, the quick buttons are sorted by name too (the server order is not), and the selected ones are disabled", async () => {
    arrangeBedTags({
      maps: [mapOf(LOST), mapOf(ISOLATION)],
      tags: [STRICT, OXYGEN, LOST, ISOLATION],
    });
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');

    expect(chipNames(dialog)).toEqual([
      'Remove tag Isolation',
      'Remove tag Lost',
    ]);
    const buttons = quick(dialog).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Isolation',
      'Lost',
      'Oxygen',
      'Strict Isolation',
    ]);
    expect(
      buttons.map((button) => (button as HTMLButtonElement).disabled),
    ).toEqual([true, true, false, false]);
  });

  it('BM-TAG-35: a bed map whose tag is absent from GET bedTag (a voided tag) is still a chip, and removing it sends the DELETE of that map', async () => {
    const voided: BedTag = { id: 9, uuid: 'uuid-old', name: 'Old tag' };
    const state = arrangeBedTags({ maps: [mapOf(voided)] });
    mockUnassignTag.mockImplementation(() => {
      state.maps = [];
      return Promise.resolve();
    });
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
    expect(chipNames(dialog)).toEqual(['Remove tag Old tag']);
    await user.click(
      within(dialog).getByRole('button', { name: 'Remove tag Old tag' }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Update' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(mockUnassignTag).toHaveBeenCalledTimes(1);
    expect(mockUnassignTag).toHaveBeenCalledWith('map-uuid-old');
    expect(mockAssignTag).not.toHaveBeenCalled();
  });

  it('DEF-TAG-03, BM-TAG-25: Update without any change sends nothing, shows no toast and closes the dialog', async () => {
    arrangeBedTags({ maps: [mapOf(LOST)] });
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
    await user.click(within(dialog).getByRole('button', { name: 'Update' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(mockAssignTag).not.toHaveBeenCalled();
    expect(mockUnassignTag).not.toHaveBeenCalled();
    expect(mockAddNotification).not.toHaveBeenCalled();
  });

  it('DEF-TAG-01, BM-TAG-27: while the update runs Update is disabled (no second request), the input is disabled, "Updating tags..." is announced, and Cancel, close and Escape do nothing', async () => {
    const state = arrangeBedTags({ maps: [mapOf(LOST)] });
    let finish: () => void = () => undefined;
    mockAssignTag.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => {
            state.maps = [mapOf(LOST), mapOf(STRICT)];
            resolve({ uuid: 'new-map' });
          };
        }),
    );
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
    await user.click(
      quick(dialog).getByRole('button', { name: 'Strict Isolation' }),
    );
    const update = within(dialog).getByRole('button', { name: 'Update' });
    await user.click(update);

    expect(await within(dialog).findByRole('status')).toHaveTextContent(
      'Updating tags...',
    );
    expect(update).toBeDisabled();
    await user.click(update);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await user.keyboard('{Escape}');
    expect(
      screen.getByRole('dialog', { name: 'Bed Tagging' }),
    ).toBeInTheDocument();
    expect(mockAssignTag).toHaveBeenCalledTimes(1);

    await act(async () => finish());
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  it('DEF-TAG-07, BM-TAG-48: the dialog is named by its visible "Bed Tagging" heading', async () => {
    arrangeBedTags();
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);

    // Carbon's Modal names the dialog with an aria-label equal to the heading text (Modal.js:207), not with an
    // aria-labelledby id, so the legacy dangling `aria-labelledby="dialog-label"` cannot occur.
    expect(dialog).toHaveAccessibleName('Bed Tagging');
    expect(
      within(dialog).getByRole('heading', { name: 'Bed Tagging' }),
    ).toBeInTheDocument();
  });

  it('DEF-TAG-10, BM-TAG-49: with a tagged bed and a colour configuration no BedTag object cached from the API gains a color property', async () => {
    arrangeBedTags({ maps: [mapOf(LOST)] });
    const user = userEvent.setup();
    const { client } = renderBedPage(bedUrl(1), {
      config: { colorForTags: [{ name: 'Lost', color: '#ff0000' }] },
    });

    const dialog = await openDialog(user);
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
    await settleQueries(client);

    const master =
      client.getQueryData<BedTag[]>(['inpatient', 'bedTags']) ?? [];
    const layout = client.getQueryData<{
      bedLayouts: Array<{ bedTagMaps: Array<{ bedTag: BedTag }> }>;
    }>(['inpatient', 'ward', 'W-GEN']);
    const fromLayout =
      layout?.bedLayouts.flatMap((item) =>
        item.bedTagMaps.map((map) => map.bedTag),
      ) ?? [];
    expect(master.length).toBeGreaterThan(0);
    expect(fromLayout).toHaveLength(1);
    [...master, ...fromLayout].forEach((tag) =>
      expect(Object.keys(tag).sort()).toEqual(['id', 'name', 'uuid']),
    );
  });

  it('FR-TAG-004: a background refetch of the ward while the dialog is open does not reset the draft', async () => {
    const state = arrangeBedTags({ maps: [mapOf(LOST)] });
    const user = userEvent.setup();
    const { client } = renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);
    await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
    await user.click(
      quick(dialog).getByRole('button', { name: 'Strict Isolation' }),
    );
    const calls = mockDetail.mock.calls.length;
    state.maps = [mapOf(LOST), mapOf(ISOLATION)];
    await act(async () => {
      await client.invalidateQueries({
        queryKey: ['inpatient', 'ward', 'W-GEN'],
      });
    });
    await settleQueries(client);

    expect(mockDetail.mock.calls.length).toBeGreaterThan(calls);
    expect(chipNames(dialog)).toEqual([
      'Remove tag Lost',
      'Remove tag Strict Isolation',
    ]);
    expect(await editButton()).toBeInTheDocument();
  });
});
