import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { settleQueries } from '../../../__tests__/settle';
import { BED_TAG_TEST_IDS } from '../../../constants/bedTags';
import { setTestLanguage } from '../../../pages/__tests__/bedPageFixtures';
import { mockDetail } from '../../../pages/__tests__/bedPageServices';
import {
  arrangeBedTags,
  bedUrl,
  failure,
  LOST,
  mapOf,
  mockAssignTag,
  mockGetBedTags,
  mockUnassignTag,
} from '../../../pages/__tests__/bedTagFixtures';
import { renderBedPage } from '../../../pages/__tests__/renderBedPage';
import { chipNames, openDialog, quick } from './dialogTestHelpers';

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

afterEach(async () => {
  await setTestLanguage('en');
});

beforeEach(() => {
  mockAddNotification.mockReset();
  mockAssignTag.mockReset();
  mockUnassignTag.mockReset();
});

/** Removes Lost, adds Strict Isolation and presses Update; returns the dialog. */
const swapLostForStrictAndUpdate = async (
  user: ReturnType<typeof userEvent.setup>,
): Promise<HTMLElement> => {
  const dialog = await openDialog(user);
  await within(dialog).findByRole('combobox');
  await user.click(
    within(dialog).getByRole('button', { name: 'Remove tag Lost' }),
  );
  await user.click(
    quick(dialog).getByRole('button', { name: 'Strict Isolation' }),
  );
  await user.click(within(dialog).getByRole('button', { name: 'Update' }));
  return dialog;
};

describe('BedTagsDialog: when saving fails', () => {
  it('DEF-TAG-02, BM-TAG-29: when every request fails there is no success toast, the dialog stays open with the draft, each failed tag is named and one error notification is raised', async () => {
    arrangeBedTags({ maps: [mapOf(LOST)] });
    mockAssignTag.mockRejectedValue(failure(500, 'SQL exploded'));
    mockUnassignTag.mockRejectedValue(failure(500));
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));
    await screen.findByText('Lost');
    const wardLoads = mockDetail.mock.calls.length;

    const dialog = await swapLostForStrictAndUpdate(user);

    expect(
      await within(dialog).findByText('Could not add tag Strict Isolation.'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Could not remove tag Lost.'),
    ).toBeInTheDocument();
    // The ward is refetched even though nothing was saved: the server may hold a different state (DEF-TAG-02).
    await waitFor(() =>
      expect(mockDetail.mock.calls.length).toBeGreaterThan(wardLoads),
    );
    expect(
      within(dialog).getByTestId(BED_TAG_TEST_IDS.failures),
    ).toHaveAttribute('role', 'alert');
    expect(chipNames(dialog)).toEqual(['Remove tag Strict Isolation']);
    expect(
      within(dialog).getByRole('button', { name: 'Update' }),
    ).toBeEnabled();
    expect(mockAddNotification).toHaveBeenCalledTimes(1);
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        title: 'Tags not updated',
        message:
          'The bed tags could not be updated. Review the errors and try again.',
      }),
    );
    expect(
      within(dialog).queryByText(/Some changes were saved/),
    ).not.toBeInTheDocument();
    // The server's own text is never displayed (AD-12).
    expect(screen.queryByText(/SQL exploded/)).not.toBeInTheDocument();
  });

  it('BM-TAG-30, BM-TAG-44: a POST refused with 403 (a refusal the UI gate did not predict, for example a privilege revoked or missing on the server) shows the permission message, keeps the draft and shows no success', async () => {
    arrangeBedTags({ maps: [] });
    mockAssignTag.mockRejectedValue(failure(403));
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);
    await within(dialog).findByRole('combobox');
    await user.click(
      quick(dialog).getByRole('button', { name: 'Strict Isolation' }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Update' }));

    expect(
      await within(dialog).findByText(
        'You do not have permission to change bed tags.',
      ),
    ).toBeInTheDocument();
    expect(chipNames(dialog)).toEqual(['Remove tag Strict Isolation']);
    expect(mockAddNotification).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success' }),
    );
  });

  it('AD-12: an update that throws before it can report still keeps the dialog and raises one error notification, never a success', async () => {
    arrangeBedTags({ maps: [] });
    mockAssignTag.mockImplementation(() => {
      throw new Error('boom');
    });
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);
    await within(dialog).findByRole('combobox');
    await user.click(
      quick(dialog).getByRole('button', { name: 'Strict Isolation' }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Update' }));

    expect(
      await screen.findByRole('dialog', { name: 'Bed Tagging' }),
    ).toBeInTheDocument();
    expect(
      await within(dialog).findByTestId(BED_TAG_TEST_IDS.failures),
    ).toHaveAttribute('role', 'alert');
    const region = within(dialog).getByTestId(BED_TAG_TEST_IDS.failures);
    // Nothing is known about which tag failed, so the region shows its title only.
    expect(within(region).queryByRole('list')).not.toBeInTheDocument();
    expect(within(region).queryByText(/Could not/)).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Update' }),
    ).toBeEnabled();
    expect(chipNames(dialog)).toEqual(['Remove tag Strict Isolation']);
    expect(mockAddNotification).toHaveBeenCalledTimes(1);
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error' }),
    );
  });
});

describe('BedTagsDialog: when the tag list cannot be shown', () => {
  it('BM-TAG-09: while GET bedTag is pending the dialog shows a loading state and Update is disabled', async () => {
    arrangeBedTags();
    mockGetBedTags.mockReturnValue(new Promise(() => undefined));
    const user = userEvent.setup();
    const { client } = renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);

    expect(
      await within(dialog).findByText('Loading tags...'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Update' }),
    ).toBeDisabled();
    await settleQueries(client, 1);
  });

  it.each([
    ['BM-TAG-10', 500],
    ['BM-TAG-43', 403],
  ])(
    '%s: GET bedTag answering %s shows "Could not load bed tags." with Retry and a disabled Update instead of a blank dialog, and Retry recovers',
    async (_id, status) => {
      arrangeBedTags({ maps: [mapOf(LOST)] });
      mockGetBedTags.mockRejectedValueOnce(failure(status));
      const user = userEvent.setup();
      renderBedPage(bedUrl(1));

      const dialog = await openDialog(user);

      expect(
        await within(dialog).findByText('Could not load bed tags.'),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByRole('button', { name: 'Update' }),
      ).toBeDisabled();
      expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Retry' }));

      expect(await within(dialog).findByRole('combobox')).toBeEnabled();
      expect(
        within(dialog).queryByText('Could not load bed tags.'),
      ).not.toBeInTheDocument();
      expect(
        within(dialog).getByRole('button', { name: 'Update' }),
      ).toBeEnabled();
      expect(mockGetBedTags).toHaveBeenCalledTimes(2);
    },
  );

  it("BM-TAG-11: with no tags configured the dialog says so, the input is disabled, the bed's own tags can still be removed, and Update with no change is a silent no-op", async () => {
    arrangeBedTags({ maps: [mapOf(LOST)], tags: [] });
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    const dialog = await openDialog(user);

    expect(
      await within(dialog).findByText('No bed tags have been configured.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox')).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Remove tag Lost' }),
    ).toBeEnabled();
    await user.click(within(dialog).getByRole('button', { name: 'Update' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(mockAssignTag).not.toHaveBeenCalled();
    expect(mockUnassignTag).not.toHaveBeenCalled();
    expect(mockAddNotification).not.toHaveBeenCalled();
  });
});

describe('BedTagsDialog: Spanish', () => {
  it('BM-TAG-36 (aspect): in Spanish the dialog, its context labels, its buttons and its failure lines are translated and no raw key shows', async () => {
    arrangeBedTags();
    mockAssignTag.mockRejectedValue(failure(500));
    await setTestLanguage('es');
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));

    await user.click(
      await screen.findByRole('button', {
        name: 'Editar etiquetas de la cama G1',
      }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Etiquetado de camas',
    });
    await within(dialog).findByRole('combobox', {
      name: 'Agregar una etiqueta',
    });
    await user.click(
      within(
        within(dialog).getByRole('group', { name: 'Etiquetas disponibles' }),
      ).getByRole('button', { name: 'Strict Isolation' }),
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Actualizar' }),
    );

    expect(
      await within(dialog).findByText(
        'No se pudo agregar la etiqueta Strict Isolation.',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Cama# G1')).toBeInTheDocument();
    expect(within(dialog).getByText('Depto: General Ward')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    ).toBeInTheDocument();
    expect(dialog.textContent).not.toMatch(/INPATIENT_|_KEY/);
  });
});
