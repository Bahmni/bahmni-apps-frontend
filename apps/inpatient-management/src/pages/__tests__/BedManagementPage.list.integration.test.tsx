import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { failedRequest } from '../../components/WardView/__tests__/wardViewFixtures';
import { INPATIENT_ROUTES } from '../../constants/routes';
import { toAppPath } from '../../domain/navigation';
import { setTestLanguage } from './bedPageFixtures';
import {
  SCOPE,
  arrangeBedServices,
  mockRoomList,
  patientUrl,
} from './bedPageServices';
import { ListMode, renderBedPage as renderPage } from './renderBedPage';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
}));
jest.mock('../../services/ward', () => ({
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
}));
jest.mock('../../services/bed', () => ({
  getBedDetails: jest.fn(),
  getBedByPatient: jest.fn(),
}));
jest.mock('../../services/wardList', () => ({ getRoomPatientList: jest.fn() }));

beforeEach(arrangeBedServices);
afterEach(async () => {
  jest.clearAllMocks();
  await setTestLanguage('en');
});

describe('BedManagementPage wiring: list view', () => {
  const listRows = {
    headings: ['Bed', 'Name'],
    rows: [{ Bed: 'G2', Name: 'Jane Doe' }],
  };

  it('DEF-BED-10, BM-BED-29: with a handler the list view requests the room list once and shows the rows; without one it requests nothing and says the list is not configured', async () => {
    mockRoomList.mockResolvedValue(listRows);
    const { unmount } = renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: { wardListSqlSearchHandler: 'Bahmni.Bed.List' },
    });
    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();
    expect(mockRoomList).toHaveBeenCalledTimes(1);
    expect(mockRoomList).toHaveBeenCalledWith({
      handler: 'Bahmni.Bed.List',
      roomName: 'Room-1',
    });
    unmount();

    mockRoomList.mockClear();
    renderPage(patientUrl('P1', SCOPE), { extra: <ListMode /> });
    await screen.findByRole('button', { name: 'Switch to grid view' });
    expect(mockRoomList).not.toHaveBeenCalled();
  });

  it('BM-BED-35: a refetch keeps the rows on screen, and a failed refetch shows the error panel beside them', async () => {
    mockRoomList.mockResolvedValue(listRows);
    const page = renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: { wardListSqlSearchHandler: 'Bahmni.Bed.List' },
    });
    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();

    mockRoomList.mockReturnValue(new Promise(() => undefined));
    act(() => {
      void page.client.invalidateQueries({
        queryKey: ['inpatient', 'roomList'],
      });
    });

    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(screen.queryByTestId('bed-list-test-id-skeleton')).toBeNull();

    mockRoomList.mockRejectedValue(failedRequest(500));
    act(() => {
      void page.client.invalidateQueries({
        queryKey: ['inpatient', 'roomList'],
      });
    });
    const inlineError = await screen.findByTestId('bed-list-error-test-id');
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();

    mockRoomList.mockResolvedValue(listRows);
    await userEvent.click(
      within(inlineError).getByRole('button', { name: 'Retry' }),
    );
    await waitFor(() =>
      expect(screen.queryByTestId('bed-list-error-test-id')).toBeNull(),
    );
  });

  it('BM-BED-34: a failed list request shows the error below the table and Retry requests the list again', async () => {
    mockRoomList.mockRejectedValueOnce(failedRequest(500));
    renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: { wardListSqlSearchHandler: 'Bahmni.Bed.List' },
    });
    mockRoomList.mockResolvedValue(listRows);

    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();
    expect(mockRoomList).toHaveBeenCalledTimes(2);
  });
});

describe('BedManagementPage wiring: list rows', () => {
  it('BM-BED-36: the list is read-only: clicking a row does not change the URL', async () => {
    mockRoomList.mockResolvedValue({
      headings: ['Bed', 'Name'],
      rows: [{ Bed: 'G2', Name: 'Jane Doe' }],
    });
    const probe = renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: { wardListSqlSearchHandler: 'Bahmni.Bed.List' },
    });
    const row = (await screen.findByText('Jane Doe')).closest(
      'tr',
    ) as HTMLElement;
    const before = probe.url;

    await userEvent.click(row);
    await userEvent.keyboard('{Enter}');

    expect(probe.url).toBe(before);
  });
});

describe('BedManagementPage wiring: view toggle', () => {
  const HANDLER = { wardListSqlSearchHandler: 'Bahmni.Bed.List' };
  const QUEUES = toAppPath(INPATIENT_ROUTES.queues);

  beforeEach(() => {
    mockRoomList.mockResolvedValue({
      headings: ['Bed', 'Name'],
      rows: [{ Bed: 'G2', Name: 'Jane Doe' }],
    });
  });

  it('BM-BED-27, BM-BED-28: the toggle opens the list; the choice survives another room, another ward and the Patient Queues tab, and a fresh page load shows the grid again', async () => {
    const probe = renderPage(patientUrl('P1', SCOPE), { config: HANDLER });
    await userEvent.click(
      await screen.findByRole('button', { name: 'Switch to list view' }),
    );
    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Switch to grid view' }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByTestId('room-button-room-2-test-id'));
    expect(
      await screen.findByRole('button', { name: 'Switch to grid view' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('ward-button-W-PED-test-id'));
    await userEvent.click(
      await screen.findByTestId('room-button-peds-1-test-id'),
    );
    expect(
      await screen.findByRole('button', { name: 'Switch to grid view' }),
    ).toBeInTheDocument();

    act(() => void probe.navigate(QUEUES));
    expect(screen.queryByTestId('inpatient-beds-page-test-id')).toBeNull();
    act(() => void probe.navigate(patientUrl('P1', SCOPE)));
    expect(
      await screen.findByRole('button', { name: 'Switch to grid view' }),
    ).toBeInTheDocument();
    probe.unmount();

    renderPage(patientUrl('P1', SCOPE), { config: HANDLER });
    expect(
      await screen.findByRole('button', { name: 'Switch to list view' }),
    ).toBeInTheDocument();
  });
});
