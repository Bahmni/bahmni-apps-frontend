import type { AdmissionLocationDetailResponse } from '@bahmni/services';
import {
  getAdmissionLocations,
  getAdmissionLocationDetail,
  getBedById,
  getBedsByPatient,
} from '@bahmni/services';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  toWardEntries,
  toDetailResponse,
} from '../../../domain/__tests__/apiFixtures';
import { emptyCell } from '../../../domain/__tests__/factories';
import type { AdmissionLocationLayout } from '../../../types/ward';
import {
  BEDS,
  GENERAL,
  WARDS,
  available,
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

describe('WardView: choose a ward', () => {
  it('DEF-WARD-01 / BM-WARD-02: every ward is a button in list order, none is pressed and the ward prompt shows', async () => {
    renderWardView();

    await screen.findByRole('button', { name: 'Emergency' });

    expect(wardButtons().map((button) => button.textContent)).toEqual([
      'Emergency',
      'General Ward',
      'Pediatric Ward',
    ]);
    wardButtons().forEach((button) =>
      expect(button).toHaveAttribute('aria-pressed', 'false'),
    );
    expect(
      screen.getByText('Select a ward to see its rooms.'),
    ).toBeInTheDocument();
  });

  it('DEF-WARD-08 / BM-WARD-03: the ward list is not filtered by the login location', async () => {
    document.cookie = `bahmni.user.location=${encodeURIComponent(
      JSON.stringify({ name: 'General Ward', uuid: 'W-GEN' }),
    )}`;
    try {
      renderWardView();

      await screen.findByRole('button', { name: 'Pediatric Ward' });

      expect(wardButtons()).toHaveLength(3);
    } finally {
      document.cookie =
        'bahmni.user.location=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }
  });

  it('BM-WARD-04: clicking a ward records it in the URL, presses it and requests its detail once', async () => {
    const user = userEvent.setup();
    const { location } = renderWardView();

    await user.click(
      await screen.findByRole('button', { name: 'General Ward' }),
    );

    expect(location.current).toBe(`${BEDS}?ward=W-GEN`);
    await screen.findByRole('button', { name: /General Ward Room-1/ });
    expect(
      screen.getByRole('button', { name: 'General Ward' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(mockGetDetail).toHaveBeenCalledTimes(1);
    expect(mockGetDetail).toHaveBeenCalledWith('W-GEN');
  });

  it('DEF-WARD-12 / BM-WARD-05, BM-WARD-31: totals and room tile show numbers and words as separate texts without parentheses', async () => {
    renderWardView(`${BEDS}?ward=W-GEN`);

    const room = await screen.findByRole('button', {
      name: 'General Ward Room-1, 5 beds, 5 available, 0 occupied',
    });
    const totals = screen.getByLabelText('Ward totals');

    expect(totals).toHaveTextContent(/Total Beds\s+5/);
    expect(totals).toHaveTextContent(/5\s+Available/);
    expect(totals).toHaveTextContent(/0\s+Occupied/);
    expect(totals).not.toHaveTextContent('(');
    expect(room).toHaveTextContent('5 beds');
    expect(room).toHaveTextContent(/5\s+Available/);
    expect(room).toHaveTextContent(/0\s+Occupied/);
    expect(room).not.toHaveTextContent('(');
  });

  it('BM-WARD-06: a room named like the ward (beds mapped on the ward itself) is listed with its beds', async () => {
    mockGetDetail.mockResolvedValue(
      toDetailResponse(
        layout('W-EMG', 'Emergency', [
          { room: 'Emergency Ward', statuses: available(4) },
        ]),
      ),
    );
    renderWardView(`${BEDS}?ward=W-EMG`);

    expect(
      await screen.findByRole('button', {
        name: 'Emergency Ward, 4 beds, 4 available, 0 occupied',
      }),
    ).toBeInTheDocument();
  });

  it('DEF-WARD-02 / BM-WARD-39: after two quick ward clicks the second ward is selected and only its data is shown, whatever order the answers arrive in', async () => {
    const user = userEvent.setup();
    const answers: Record<string, (value: AdmissionLocationLayout) => void> =
      {};
    mockGetDetail.mockImplementation(
      (uuid: string) =>
        new Promise<AdmissionLocationDetailResponse>((resolve) => {
          answers[uuid] = (value) => resolve(toDetailResponse(value));
        }),
    );
    const { location } = renderWardView();

    await user.click(
      await screen.findByRole('button', { name: 'General Ward' }),
    );
    await user.click(screen.getByRole('button', { name: 'Pediatric Ward' }));
    await waitFor(() => expect(Object.keys(answers)).toHaveLength(2));
    answers['W-PED'](
      layout('W-PED', 'Pediatric Ward', [
        { room: 'Pediatric Ward Room-1', statuses: available(3) },
      ]),
    );
    await screen.findByRole('button', { name: /Pediatric Ward Room-1/ });
    answers['W-GEN'](GENERAL);

    await waitFor(() =>
      expect(screen.getByLabelText('Ward totals')).toHaveTextContent(
        /Total Beds\s+3/,
      ),
    );
    expect(location.current).toBe(`${BEDS}?ward=W-PED`);
    expect(
      screen.getByRole('button', { name: 'Pediatric Ward' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: 'General Ward' }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen.queryByRole('button', { name: /General Ward Room-1/ }),
    ).not.toBeInTheDocument();
  });
});

describe('WardView: choose a room', () => {
  it('BM-WARD-09: the room prompt shows until a room is clicked, then the room is pressed and the prompt is gone', async () => {
    const user = userEvent.setup();
    renderWardView(`${BEDS}?ward=W-GEN`);

    expect(
      await screen.findByText('Select a room to see its beds.'),
    ).toBeInTheDocument();
    const room = screen.getByRole('button', { name: /General Ward Room-1/ });
    expect(room).toHaveAttribute('aria-pressed', 'false');

    await user.click(room);

    expect(
      screen.getByRole('button', { name: /General Ward Room-1/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.queryByText('Select a room to see its beds.'),
    ).not.toBeInTheDocument();
  });

  it('FR-WARD-029: a room with beds shows a decorative occupancy meter (occupied of total), a room without beds shows none', async () => {
    const withBeds = layout('W-GEN', 'General Ward', [
      { room: 'Room-A', statuses: ['OCCUPIED', 'AVAILABLE', 'AVAILABLE'] },
    ]);
    mockGetDetail.mockResolvedValue(
      toDetailResponse({
        ...withBeds,
        bedLayouts: [...withBeds.bedLayouts, emptyCell(2, 1, 'Room-Empty')],
      }),
    );
    renderWardView(`${BEDS}?ward=W-GEN`);

    const roomA = await screen.findByRole('button', { name: /^Room-A,/ });
    const meter = within(roomA).getByRole('progressbar', { hidden: true });
    expect(meter).toHaveAttribute('aria-valuenow', '1');
    expect(meter).toHaveAttribute('aria-valuemax', '3');
    expect(meter.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(roomA).toHaveTextContent(/1\s+Occupied/);

    const empty = screen.getByRole('button', { name: /^Room-Empty,/ });
    expect(empty).toHaveTextContent('0 beds');
    expect(
      within(empty).queryByRole('progressbar', { hidden: true }),
    ).not.toBeInTheDocument();
  });
});
