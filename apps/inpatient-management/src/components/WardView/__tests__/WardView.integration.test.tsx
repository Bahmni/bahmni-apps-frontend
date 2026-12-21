import {
  getAdmissionLocations,
  getAdmissionLocationDetail,
  getBedById,
  getBedsByPatient,
  assignBed,
} from '@bahmni/services';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { buildBedsPath } from '../../../constants/routes';
import {
  toDetailResponse,
  toWardEntries,
  toBedResponse,
} from '../../../domain/__tests__/apiFixtures';
import { toAppPath } from '../../../domain/navigation';
import { useAssignBed } from '../../../hooks/useAssignBed';
import type { BedDetails } from '../../../types/bed';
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
  assignBed: jest.fn(),
}));

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: () => ({ addNotification: jest.fn() }),
}));

const mockGetWards = getAdmissionLocations as jest.Mock;
const mockGetDetail = getAdmissionLocationDetail as jest.Mock;
const mockGetBed = getBedById as jest.Mock;
const mockAssign = assignBed as jest.Mock;
const mockGetPatientBed = getBedsByPatient as jest.Mock;

const BED_ROUTE = toAppPath(buildBedsPath({ bedId: 9 }));
const SELECT_WARD_PROMPT = 'Select a ward to see its rooms.';

const bedDetails = (overrides: Partial<BedDetails>): BedDetails => ({
  bedId: 9,
  bedNumber: 'G5',
  bedTypeName: null,
  roomName: 'General Ward Room-1',
  wardUuid: 'W-GEN',
  wardName: 'General Ward',
  physicalLocationUuid: 'L-1',
  patients: [],
  ...overrides,
});

beforeEach(() => {
  mockGetWards.mockResolvedValue(toWardEntries(WARDS));
  mockGetDetail.mockImplementation(async (uuid: string) =>
    toDetailResponse(
      uuid === 'W-EMG'
        ? layout('W-EMG', 'Emergency', [
            { room: 'Emergency Ward', statuses: available(4) },
          ])
        : GENERAL,
    ),
  );
});

afterEach(() => {
  mockGetWards.mockReset();
  mockGetDetail.mockReset();
  mockGetBed.mockReset();
  mockGetPatientBed.mockReset();
  mockAssign.mockReset();
});

describe('WardView wiring: bed and patient context', () => {
  it('BM-WARD-42 (wiring): a bed mapped directly on the Emergency ward selects that ward and its room without a not-found message', async () => {
    mockGetBed.mockResolvedValue(
      toBedResponse(
        bedDetails({
          wardUuid: 'H',
          physicalLocationUuid: 'W-EMG',
          roomName: 'Emergency Ward',
        }),
      ),
    );
    renderWardView(BED_ROUTE);

    expect(
      await screen.findByRole('button', { name: /^Emergency Ward,/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Emergency' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.queryByText('The selected ward was not found.'),
    ).not.toBeInTheDocument();
  });

  it('FR-WARD-027: while the bed of the route is loading the ward prompt is not shown, and it appears if the bed cannot be read', async () => {
    let fail: (reason: Error) => void = () => undefined;
    mockGetBed.mockReturnValue(
      new Promise((_resolve, reject) => {
        fail = reject;
      }),
    );
    renderWardView(BED_ROUTE);

    await screen.findByRole('button', { name: 'Emergency' });
    expect(screen.queryByText(SELECT_WARD_PROMPT)).not.toBeInTheDocument();

    fail(new Error('boom'));

    expect(await screen.findByText(SELECT_WARD_PROMPT)).toBeInTheDocument();
  });
});

const TransferTrigger = () => {
  const { mutate } = useAssignBed();
  return (
    <button
      type="button"
      onClick={() =>
        mutate({ bedId: 7, patientUuid: 'P1', encounterUuid: 'E1' })
      }
    >
      transfer
    </button>
  );
};

describe('WardView wiring: counts after an assignment', () => {
  it('DEF-WARD-07 / BM-WARD-22: after a transfer the totals and both room tiles show the server numbers without a reload, the old bed is freed', async () => {
    const user = userEvent.setup();
    let server = layout('W-GEN', 'General Ward', [
      { room: 'Room-1', statuses: ['OCCUPIED', ...available(4)] },
      { room: 'Room-2', statuses: available(2) },
    ]);
    mockGetDetail.mockImplementation(async () => toDetailResponse(server));
    mockAssign.mockResolvedValue(
      toBedResponse(bedDetails({ bedId: 7, roomName: 'Room-2', patients: [] })),
    );
    renderWardView(`${BEDS}?ward=W-GEN`, <TransferTrigger />);
    await screen.findByRole('button', {
      name: 'Room-1, 5 beds, 4 available, 1 occupied',
    });
    expect(screen.getByLabelText('Ward totals')).toHaveTextContent(
      /1\s+Occupied/,
    );

    server = layout('W-GEN', 'General Ward', [
      { room: 'Room-1', statuses: available(5) },
      { room: 'Room-2', statuses: ['OCCUPIED', 'AVAILABLE'] },
    ]);
    await user.click(screen.getByRole('button', { name: 'transfer' }));

    expect(
      await screen.findByRole('button', {
        name: 'Room-1, 5 beds, 5 available, 0 occupied',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Room-2, 2 beds, 1 available, 1 occupied',
      }),
    ).toBeInTheDocument();
    // The ward still has one occupied bed: the old bed was freed, nothing was added by hand.
    expect(screen.getByLabelText('Ward totals')).toHaveTextContent(
      /1\s+Occupied/,
    );
    expect(screen.getByLabelText('Ward totals')).toHaveTextContent(
      /6\s+Available/,
    );
  });
});
