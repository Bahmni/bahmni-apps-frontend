import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockDetail, patientUrl, SCOPE } from './bedPageServices';
import {
  arrangeBedTags,
  bedUrl,
  editButton,
  LOST,
  mapOf,
  mockAssignTag,
  mockUnassignTag,
  STRICT,
  tagsRow,
  type WardTagState,
} from './bedTagFixtures';
import { renderBedPage } from './renderBedPage';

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

const addStrictAndUpdate = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await editButton());
  const dialog = await screen.findByRole('dialog', { name: 'Bed Tagging' });
  await within(dialog).findByTestId('bed-tags-tag-picker-test-id');
  await user.click(
    within(
      within(dialog).getByRole('group', { name: 'Available tags' }),
    ).getByRole('button', { name: 'Strict Isolation' }),
  );
  await user.click(within(dialog).getByRole('button', { name: 'Update' }));
  return dialog;
};

/** The ward refetch after an update waits on `release()` once `hold` is set. */
const holdWardRefetch = () => {
  const gate = { hold: false, release: () => undefined as void };
  const answer = mockDetail.getMockImplementation() as (
    uuid: string,
  ) => Promise<unknown>;
  mockDetail.mockImplementation((uuid: string) =>
    gate.hold
      ? new Promise((resolve) => {
          gate.release = () => resolve(answer(uuid));
        })
      : answer(uuid),
  );
  return gate;
};

const assignThatSucceeds = (state: WardTagState) =>
  mockAssignTag.mockImplementation(() => {
    state.maps = [...(state.maps ?? []), mapOf(STRICT)];
    // The LIVE shape of the POST response: the name is null and the uuid is random (E19).
    return Promise.resolve({
      uuid: 'new-map',
      bedTag: { id: 3, name: null, uuid: 'random-uuid' },
    });
  });

describe('Bed tags on the bed route (wiring)', () => {
  it('DEF-TAG-04, BM-TAG-26, BM-TAG-45: the dialog closes only after the ward refetch settles, one success toast shows, and the Tags row comes from the refetched layout, never from the POST response', async () => {
    const state = arrangeBedTags({ maps: [mapOf(LOST)] });
    assignThatSucceeds(state);
    const gate = holdWardRefetch();
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));
    await screen.findByText('Lost');

    gate.hold = true;
    await addStrictAndUpdate(user);

    await waitFor(() => expect(mockAssignTag).toHaveBeenCalledTimes(1));
    expect(mockAssignTag).toHaveBeenCalledWith({ bedId: 1, bedTagId: 3 });
    // The POST has answered but the ward refetch is held: the dialog stays and nothing was patched by hand.
    expect(
      screen.getByRole('dialog', { name: 'Bed Tagging' }),
    ).toBeInTheDocument();
    expect(mockAddNotification).not.toHaveBeenCalled();
    expect(tagsRow()).not.toHaveTextContent('Strict Isolation');
    expect(
      screen.queryByRole('button', { name: /^Bed G1.*Strict Isolation/ }),
    ).not.toBeInTheDocument();

    await act(async () => gate.release());
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    expect(mockAddNotification).toHaveBeenCalledTimes(1);
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'success',
        title: 'Bed Tagging',
        message: 'Tags Updated Successfully',
      }),
    );
    expect(tagsRow()).toHaveTextContent('Lost');
    expect(tagsRow()).toHaveTextContent('Strict Isolation');
    // The grid cell of G1 names its tags from the same refetched layout.
    expect(
      await screen.findByRole('button', { name: /Bed G1.*Strict Isolation/ }),
    ).toBeInTheDocument();
    await waitFor(async () => expect(await editButton()).toHaveFocus());
  });

  it('DEF-TAG-17, BM-TAG-42: the first tag added to a bed whose layout carried no tag list shows in the Tags row without a reload', async () => {
    const state = arrangeBedTags({ maps: null });
    assignThatSucceeds(state);
    const user = userEvent.setup();
    renderBedPage(bedUrl(1));
    await screen.findByText('Room-1', { selector: 'dd' });
    expect(tagsRow()).not.toHaveTextContent('Strict Isolation');

    await addStrictAndUpdate(user);

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(tagsRow()).toHaveTextContent('Strict Isolation');
  });

  it('FR-TAG-001: when the route stops showing the bed during an update the dialog closes, no request is added, and the update still settles, refetches and notifies', async () => {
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
    const probe = renderBedPage(bedUrl(1));
    await screen.findByText('Lost');
    await addStrictAndUpdate(user);
    await waitFor(() => expect(mockAssignTag).toHaveBeenCalledTimes(1));

    await act(async () => probe.navigate(patientUrl('P1', SCOPE)));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const refetches = mockDetail.mock.calls.length;
    await act(async () => finish());

    await waitFor(() => expect(mockAddNotification).toHaveBeenCalledTimes(1));
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success' }),
    );
    await waitFor(() =>
      expect(mockDetail.mock.calls.length).toBeGreaterThan(refetches),
    );
    expect(mockAssignTag).toHaveBeenCalledTimes(1);
    expect(mockUnassignTag).not.toHaveBeenCalled();
  });
});
