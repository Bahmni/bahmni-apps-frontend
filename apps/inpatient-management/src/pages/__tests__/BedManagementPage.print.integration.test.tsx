import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { BedToolbarSlots } from '../../components/BedToolbar';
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

describe('BedManagementPage wiring: print slot', () => {
  it('DEF-PRINT-03, BM-BED-62: the print slot receives the rows in the order the list shows, and the server order after the third click', async () => {
    mockRoomList.mockResolvedValue({
      headings: ['Bed', 'Name'],
      rows: [
        { Bed: 'G1', Name: 'Bob' },
        { Bed: 'G2', Name: 'Alice' },
        { Bed: 'G3', Name: 'Carol' },
      ],
    });
    const printAction: BedToolbarSlots['printAction'] = (ctx) => (
      <output data-testid="print-context-test-id">
        {ctx.headings.join('|')}:{ctx.rows.map((row) => row.Name).join(',')}
      </output>
    );
    renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: {
        wardListSqlSearchHandler: 'Bahmni.Bed.List',
        wardListPrintEnabled: true,
      },
      printAction,
    });
    const shown = () => screen.getByTestId('print-context-test-id').textContent;
    expect(
      await screen.findByTestId('print-context-test-id'),
    ).toHaveTextContent('Bed|Name:Bob,Alice,Carol');

    const header = screen.getByRole('button', { name: /Name/ });
    await userEvent.click(header);
    expect(shown()).toBe('Bed|Name:Alice,Bob,Carol');
    await userEvent.click(header);
    expect(shown()).toBe('Bed|Name:Carol,Bob,Alice');
    await userEvent.click(header);
    expect(shown()).toBe('Bed|Name:Bob,Alice,Carol');
  });

  it('BM-BED-62: the print order stays equal to the displayed order after the list is closed and reopened and after another room is shown', async () => {
    mockRoomList.mockImplementation(({ roomName }: { roomName: string }) =>
      Promise.resolve({
        headings: ['Bed', 'Name'],
        rows: (roomName === 'Room-1'
          ? ['Bob', 'Alice', 'Carol']
          : ['Zed', 'Yan', 'Xia']
        ).map((Name, index) => ({ Bed: `G${index}`, Name })),
      }),
    );
    const printAction: BedToolbarSlots['printAction'] = (ctx) => (
      <output data-testid="print-context-test-id">
        {ctx.rows.map((row) => row.Name).join(',')}
      </output>
    );
    renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: {
        wardListSqlSearchHandler: 'Bahmni.Bed.List',
        wardListPrintEnabled: true,
      },
      printAction,
    });
    const printed = () =>
      screen.getByTestId('print-context-test-id').textContent;
    const displayed = () =>
      screen
        .getAllByTestId(/^table-cell-row-\d+-col:Name$/)
        .map((cell) => cell.textContent)
        .join(',');
    await screen.findByText('Alice');

    await userEvent.click(screen.getByRole('button', { name: /Name/ }));
    expect(printed()).toBe(displayed());
    expect(displayed()).toBe('Alice,Bob,Carol');

    await userEvent.click(
      screen.getByRole('button', { name: 'Switch to grid view' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Switch to list view' }),
    );
    await screen.findByText('Alice');
    expect(printed()).toBe(displayed());
    expect(displayed()).toBe('Bob,Alice,Carol');

    await userEvent.click(screen.getByRole('button', { name: /Name/ }));
    await userEvent.click(screen.getByRole('button', { name: /Name/ }));
    await userEvent.click(screen.getByTestId('room-button-room-2-test-id'));
    await screen.findByText('Zed');
    expect(printed()).toBe(displayed());
    expect(displayed()).toBe('Zed,Yan,Xia');
  });

  it('BM-BED-40: without wardListPrintEnabled the print node is not rendered even when a print action is supplied', async () => {
    mockRoomList.mockResolvedValue({
      headings: ['Bed', 'Name'],
      rows: [{ Bed: 'G1', Name: 'Bob' }],
    });
    renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: { wardListSqlSearchHandler: 'Bahmni.Bed.List' },
      printAction: () => <output data-testid="print-context-test-id" />,
    });
    await screen.findByText('Bob');

    expect(screen.queryByTestId('print-context-test-id')).toBeNull();
  });

  it('DEF-BED-18, BM-BED-39: an empty list hands the print slot a context without rows, so the node can disable itself', async () => {
    mockRoomList.mockResolvedValue({ headings: [], rows: [] });
    renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: {
        wardListSqlSearchHandler: 'Bahmni.Bed.List',
        wardListPrintEnabled: true,
      },
      printAction: (ctx) => (
        <output data-testid="print-context-test-id">{ctx.rows.length}</output>
      ),
    });

    expect(
      await screen.findByTestId('print-context-test-id'),
    ).toHaveTextContent('0');
  });
});
