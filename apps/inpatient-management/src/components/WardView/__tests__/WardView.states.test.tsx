import {
  getAdmissionLocations,
  getAdmissionLocationDetail,
  getBedById,
  getBedsByPatient,
} from '@bahmni/services';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  toWardEntries,
  toDetailResponse,
} from '../../../domain/__tests__/apiFixtures';
import {
  BEDS,
  GENERAL,
  WARDS,
  available,
  failedRequest,
  layout,
  renderWardView,
} from './wardViewFixtures';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
}));

const mockGetWards = getAdmissionLocations as jest.Mock;
const mockGetDetail = getAdmissionLocationDetail as jest.Mock;
const mockGetBed = getBedById as jest.Mock;
const mockGetPatientBed = getBedsByPatient as jest.Mock;

beforeEach(() => {
  mockGetWards.mockResolvedValue(toWardEntries(WARDS));
  mockGetDetail.mockResolvedValue(toDetailResponse(GENERAL));
  mockGetBed.mockReset();
  mockGetPatientBed.mockReset();
});

afterEach(() => {
  mockGetWards.mockReset();
  mockGetDetail.mockReset();
});

const wardButtons = () =>
  within(screen.getByRole('group', { name: 'Wards' })).getAllByRole('button');

const SKELETON_TEST_ID = /^ward-skeleton-.+-test-id$/;
const NETWORK_TEXT =
  'Cannot reach the server. Check your connection and try again.';
const SERVER_TEXT =
  'The server could not complete the request. Please try again.';
const FORBIDDEN_TEXT =
  'You do not have permission to view this information. Contact your administrator.';
const NO_ROOMS = layout('W-GEN', 'General Ward', []);

describe('WardView: states', () => {
  it('DEF-WARD-15 / BM-WARD-01: while the wards load the group shows skeleton buttons, the region is busy and no error text shows', async () => {
    mockGetWards.mockReturnValue(new Promise(() => undefined));
    renderWardView();

    const region = screen.getByTestId('ward-view-test-id');
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByTestId(SKELETON_TEST_ID)).toHaveLength(3);
    expect(within(region).queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('BM-WARD-27: an empty ward list says no wards are available', async () => {
    mockGetWards.mockResolvedValue([]);
    renderWardView();

    expect(
      await screen.findByText('No wards are available.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Wards' }),
    ).not.toBeInTheDocument();
  });

  it('BM-WARD-07: a ward without beds shows zero totals, no room buttons and the empty message', async () => {
    mockGetDetail.mockResolvedValue(toDetailResponse(NO_ROOMS));
    renderWardView(`${BEDS}?ward=W-GEN`);

    expect(
      await screen.findByText('This ward has no rooms with beds.'),
    ).toBeInTheDocument();
    const totals = screen.getByLabelText('Ward totals');
    expect(totals).toHaveTextContent(/Total Beds\s+0/);
    expect(totals).toHaveTextContent(/0\s+Available/);
    expect(totals).toHaveTextContent(/0\s+Occupied/);
    expect(
      screen.queryByRole('group', { name: 'Rooms' }),
    ).not.toBeInTheDocument();
  });

  it('DEF-WARD-09 / BM-WARD-13: an unknown ward shows the not-found message and its detail is never requested', async () => {
    renderWardView(`${BEDS}?ward=unknown-uuid`);

    expect(
      await screen.findByText('The selected ward was not found.'),
    ).toBeInTheDocument();
    expect(mockGetDetail).not.toHaveBeenCalled();
    expect(
      screen.queryByText('Select a ward to see its rooms.'),
    ).not.toBeInTheDocument();
  });

  it('BM-WARD-14: an unknown room leaves no room pressed and says so', async () => {
    renderWardView(`${BEDS}?ward=W-GEN&room=Nope`);

    expect(
      await screen.findByText('The selected room was not found in this ward.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /General Ward Room-1/ }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('BM-WARD-29: a refetch that drops the selected room leaves no room pressed and shows the room-not-found info', async () => {
    const { client } = renderWardView(
      `${BEDS}?ward=W-GEN&room=General+Ward+Room-1`,
    );
    expect(
      await screen.findByRole('button', { name: /General Ward Room-1/ }),
    ).toHaveAttribute('aria-pressed', 'true');

    mockGetDetail.mockResolvedValue(
      toDetailResponse(
        layout('W-GEN', 'General Ward', [
          { room: 'General Ward Room-2', statuses: available(2) },
        ]),
      ),
    );
    await act(() =>
      client.invalidateQueries({ queryKey: ['inpatient', 'ward'] }),
    );

    expect(
      await screen.findByText('The selected room was not found in this ward.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /General Ward Room-2/ }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('BM-WARD-24: a background refetch keeps the totals and rooms on screen without a skeleton', async () => {
    const { client } = renderWardView(`${BEDS}?ward=W-GEN`);
    await screen.findByRole('button', { name: /General Ward Room-1/ });

    mockGetDetail.mockReturnValue(new Promise(() => undefined));
    void act(() => {
      void client.invalidateQueries({ queryKey: ['inpatient', 'ward'] });
    });

    await waitFor(() => expect(mockGetDetail).toHaveBeenCalledTimes(2));
    expect(
      screen.getByRole('button', { name: /General Ward Room-1/ }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Ward totals')).toHaveTextContent(
      /Total Beds\s+5/,
    );
    expect(screen.getByTestId('ward-view-test-id')).toHaveAttribute(
      'aria-busy',
      'false',
    );
  });

  it('BM-WARD-24: when that refetch fails the totals and rooms stay and an error panel with Retry appears beside them', async () => {
    const { client } = renderWardView(`${BEDS}?ward=W-GEN`);
    await screen.findByRole('button', { name: /General Ward Room-1/ });

    mockGetDetail.mockRejectedValue(failedRequest());
    await act(() =>
      client.invalidateQueries({ queryKey: ['inpatient', 'ward'] }),
    );

    expect(await screen.findByText(NETWORK_TEXT)).toBeInTheDocument();
    expect(screen.getByTestId('ward-detail-error-test-id')).toHaveTextContent(
      NETWORK_TEXT,
    );
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /General Ward Room-1/ }),
    ).toBeInTheDocument();
  });

  it('FR-WARD-020: when a refetch of the ward list fails the ward buttons stay and the list error panel with Retry appears beside them', async () => {
    const { client } = renderWardView();
    await screen.findByRole('button', { name: 'General Ward' });

    mockGetWards.mockRejectedValue(failedRequest());
    await act(() =>
      client.invalidateQueries({ queryKey: ['inpatient', 'wards'] }),
    );

    expect(await screen.findByText(NETWORK_TEXT)).toBeInTheDocument();
    expect(screen.getByTestId('ward-list-error-test-id')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'General Ward' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('FR-WARD-020: while the ward detail loads the ward buttons stay usable, a skeleton shows and the region is busy', async () => {
    mockGetDetail.mockReturnValue(new Promise(() => undefined));
    renderWardView(`${BEDS}?ward=W-GEN`);

    expect(
      await screen.findByTestId('ward-detail-skeleton-test-id'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('ward-view-test-id')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    wardButtons().forEach((button) => expect(button).toBeEnabled());
    expect(screen.queryByLabelText('Ward totals')).not.toBeInTheDocument();
  });

  it('DEF-DATA-06 / BM-WARD-25: a 403 on the ward list shows the forbidden message and no Retry', async () => {
    mockGetWards.mockRejectedValue(failedRequest(403));
    renderWardView();

    expect(await screen.findByText(FORBIDDEN_TEXT)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Wards' }),
    ).not.toBeInTheDocument();
  });

  it('BM-WARD-26: a server error on the ward list shows its message and Retry, and Retry loads the wards', async () => {
    const user = userEvent.setup();
    mockGetWards.mockRejectedValueOnce(failedRequest(500));
    renderWardView();

    expect(await screen.findByText(SERVER_TEXT)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByRole('button', { name: 'General Ward' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(SERVER_TEXT)).not.toBeInTheDocument();
  });

  it('BM-WARD-28: a network error on the ward detail shows an error panel with Retry under ward buttons that stay usable, and Retry loads the ward', async () => {
    mockGetDetail.mockRejectedValue(failedRequest());
    renderWardView(`${BEDS}?ward=W-GEN`);

    expect(await screen.findByText(NETWORK_TEXT)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    wardButtons().forEach((button) => expect(button).toBeEnabled());

    mockGetDetail.mockResolvedValue(toDetailResponse(GENERAL));
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByRole('button', { name: /General Ward Room-1/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText(NETWORK_TEXT)).not.toBeInTheDocument();
  });
});
