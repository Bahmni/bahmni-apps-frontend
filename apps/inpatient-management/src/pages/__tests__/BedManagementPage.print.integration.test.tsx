import type { BedToolbarSlots } from '@bahmni/widgets';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { settleQueries } from '../../__tests__/settle';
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
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
  getSqlSearchRows: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => {
  const { useTranslation } = jest.requireActual('@bahmni/services');
  return {
    ...jest.requireActual('@bahmni/widgets'),
    useUserPrivilege: jest.fn(),
    // The widget's own rendering is proved by its package tests; here a probe keeps the icon button's contract
    // (accessible name from the option's key, `disabled`) so the page-level wiring can be asserted.
    DocumentPrintButton: ({
      printOptions,
      renderData,
      disabled,
    }: {
      printOptions?: Array<{ translationKey: string; templateId: string }>;
      renderData?: { rows?: unknown[] };
      disabled?: boolean;
    }) => {
      const { t } = useTranslation();
      const label = t(printOptions?.[0]?.translationKey ?? '');
      return (
        <button
          type="button"
          aria-label={label}
          data-template={printOptions?.[0]?.templateId}
          data-rows={String(renderData?.rows?.length ?? 0)}
          disabled={disabled}
        >
          {label}
        </button>
      );
    },
  };
});

beforeEach(arrangeBedServices);
afterEach(async () => {
  jest.clearAllMocks();
  await setTestLanguage('en');
});

describe('BedManagementPage wiring: print slot', () => {
  it('DEF-PRINT-03, BM-BED-62, BM-PRINT-12: the print slot receives the rows in the order the list shows, and the server order after the third click', async () => {
    mockRoomList.mockResolvedValue([
      { Bed: 'G1', Name: 'Bob' },
      { Bed: 'G2', Name: 'Alice' },
      { Bed: 'G3', Name: 'Carol' },
    ]);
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

    const header = screen.getByRole('button', { name: /^Name$/ });
    await userEvent.click(header);
    expect(shown()).toBe('Bed|Name:Alice,Bob,Carol');
    await userEvent.click(header);
    expect(shown()).toBe('Bed|Name:Carol,Bob,Alice');
    await userEvent.click(header);
    expect(shown()).toBe('Bed|Name:Bob,Alice,Carol');
  });

  it('BM-BED-62: the print order stays equal to the displayed order after the list is closed and reopened and after another room is shown', async () => {
    mockRoomList.mockImplementation(
      (_handler: string, { location_name }: { location_name: string }) =>
        Promise.resolve(
          (location_name === 'Room-1'
            ? ['Bob', 'Alice', 'Carol']
            : ['Zed', 'Yan', 'Xia']
          ).map((Name, index) => ({ Bed: `G${index}`, Name })),
        ),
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

    await userEvent.click(screen.getByRole('button', { name: /^Name$/ }));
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

    await userEvent.click(screen.getByRole('button', { name: /^Name$/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Name$/ }));
    await userEvent.click(screen.getByTestId('room-button-room-2-test-id'));
    await screen.findByText('Zed');
    expect(printed()).toBe(displayed());
    expect(displayed()).toBe('Zed,Yan,Xia');
  });

  it('BM-BED-40: without wardListPrintEnabled the print node is not rendered even when a print action is supplied', async () => {
    mockRoomList.mockResolvedValue([{ Bed: 'G1', Name: 'Bob' }]);
    renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: { wardListSqlSearchHandler: 'Bahmni.Bed.List' },
      printAction: () => <output data-testid="print-context-test-id" />,
    });
    await screen.findByText('Bob');

    expect(screen.queryByTestId('print-context-test-id')).toBeNull();
  });

  it('DEF-BED-18, BM-BED-39: an empty list hands the print slot a context without rows, so the node can disable itself', async () => {
    mockRoomList.mockResolvedValue([]);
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

  it('DEF-PRINT-07, BM-PRINT-01, BM-PRINT-03: with the flag on and no print action the page supplies the print control (probe) named "Print list"; with the flag off there is none', async () => {
    mockRoomList.mockResolvedValue([{ Bed: 'G1', Name: 'Bob' }]);
    const listConfig = {
      wardListSqlSearchHandler: 'Bahmni.Bed.List',
    };

    const on = renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: { ...listConfig, wardListPrintEnabled: true },
    });
    expect(
      await screen.findByRole('button', { name: 'Print list' }),
    ).toBeEnabled();
    await settleQueries(on.client);
    on.unmount();

    const off = renderPage(patientUrl('P1', SCOPE), {
      extra: <ListMode />,
      config: { ...listConfig, wardListPrintEnabled: false },
    });
    await screen.findByText('Bob');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Print list' })).toBeNull(),
    );
    await settleQueries(off.client);
  });
});
