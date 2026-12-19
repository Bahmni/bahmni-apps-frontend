import { getFormattedPatientById } from '@bahmni/services';
import { useUserPrivilege } from '@bahmni/widgets';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { flushUpdates, settleQueries } from '../../__tests__/settle';
import { failedRequest } from '../../components/WardView/__tests__/wardViewFixtures';
import { TABLET_QUERY } from '../../constants/bed';
import { buildBedsPath } from '../../constants/routes';
import { emptyCell } from '../../domain/__tests__/factories';
import { toAppPath } from '../../domain/navigation';
import { getBedByPatient, getBedDetails } from '../../services/bed';
import {
  getAdmissionLocationDetail,
  getAdmissionLocations,
} from '../../services/ward';
import type { BedLayoutItem } from '../../services/ward';
import { getRoomPatientList } from '../../services/wardList';
import {
  availableBed,
  occupiedBed,
  patientRef,
  tagMap,
} from './bedPageFixtures';
import { ListMode, renderBedPage } from './renderBedPage';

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

const mockDetail = getAdmissionLocationDetail as jest.Mock;
const mockRoomList = getRoomPatientList as jest.Mock;

const PATIENT = `${toAppPath(buildBedsPath({ patientUuid: 'P1' }))}?ward=W&room=R`;
const HANDLER = { wardListSqlSearchHandler: 'Bahmni.Bed.List' };

const serve = (bedLayouts: BedLayoutItem[]) =>
  mockDetail.mockResolvedValue({
    uuid: 'W',
    name: 'General Ward',
    totalBeds: bedLayouts.length,
    occupiedBeds: 1,
    bedLayouts,
  });

beforeEach(() => {
  (useUserPrivilege as jest.Mock).mockReturnValue({ userPrivileges: [] });
  (getFormattedPatientById as jest.Mock).mockResolvedValue({
    id: 'P1',
    fullName: 'Jane Doe',
    identifier: 'ABC100001',
    gender: 'female',
    birthDate: '1990-01-01',
  });
  (getAdmissionLocations as jest.Mock).mockResolvedValue([
    { uuid: 'W', name: 'General Ward', totalBeds: 3, occupiedBeds: 1 },
  ]);
  (getBedByPatient as jest.Mock).mockResolvedValue(null);
  (getBedDetails as jest.Mock).mockResolvedValue(null);
  mockRoomList.mockResolvedValue({ headings: ['Bed', 'Name'], rows: [] });
  serve([
    availableBed(1, { roomName: 'R', bedTagMaps: [tagMap('Lost')] }),
    occupiedBed(2, patientRef('P1'), { roomName: 'R' }),
    availableBed(7, { roomName: 'R' }),
  ]);
});

afterEach(() => jest.clearAllMocks());

describe('BedManagementPage accessibility', () => {
  it('BM-BED-43: the grid, legend and a patient with a selected bed have no violations', async () => {
    const { container, client } = renderBedPage(`${PATIENT}&bed=7`);
    await screen.findByRole('button', { name: /Bed G7/ });
    await screen.findByText('Jane Doe');
    await settleQueries(client);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BM-BED-43: a bed with more than one occupant (conflict) has no violations', async () => {
    serve([
      occupiedBed(2, patientRef('P1'), { roomName: 'R', occupantCount: 2 }),
    ]);
    const { container, client } = renderBedPage(`${PATIENT}&bed=2`);
    await screen.findByText('More than one patient is assigned to this bed.');
    await settleQueries(client);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BM-BED-43: a room without beds has no violations', async () => {
    serve([emptyCell(1, 1, 'R')]);
    const { container, client } = renderBedPage(PATIENT);
    await screen.findByText('This room has no beds.');
    await settleQueries(client);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BM-BED-43: the loading state has no violations', async () => {
    mockDetail.mockReturnValue(new Promise(() => undefined));
    const { container, client } = renderBedPage(PATIENT);
    await screen.findByTestId('ward-detail-skeleton-test-id');
    await settleQueries(client, 1);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BM-BED-43: the error state has no violations', async () => {
    mockDetail.mockRejectedValue(failedRequest(500));
    const { container, client } = renderBedPage(PATIENT);
    await screen.findByTestId('ward-detail-error-test-id');
    await settleQueries(client);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BM-BED-43: the list with rows and an empty list have no violations', async () => {
    mockRoomList.mockResolvedValue({
      headings: ['Bed', 'Name'],
      rows: [{ Bed: 'G2', Name: 'Jane Doe' }],
    });
    const withRows = renderBedPage(PATIENT, {
      extra: <ListMode />,
      config: HANDLER,
    });
    await screen.findByRole('table');
    await settleQueries(withRows.client);
    expect(await axe(withRows.container)).toHaveNoViolations();
    withRows.unmount();

    mockRoomList.mockResolvedValue({ headings: [], rows: [] });
    const empty = renderBedPage(PATIENT, {
      extra: <ListMode />,
      config: HANDLER,
    });
    await screen.findByText('There are no patients in this room.');
    await settleQueries(empty.client);
    expect(await axe(empty.container)).toHaveNoViolations();
  });

  it('BM-BED-43: the empty details panel has no violations', async () => {
    const { container, client } = renderBedPage(toAppPath(buildBedsPath()));
    await screen.findByText('Select a bed to see its details.');
    await settleQueries(client);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BM-BED-43: the panel loading, error and invalid-link states have no violations', async () => {
    (getFormattedPatientById as jest.Mock).mockReturnValue(
      new Promise(() => undefined),
    );
    const loading = renderBedPage(PATIENT);
    await screen.findByTestId('bed-panel-skeleton-test-id');
    await settleQueries(loading.client, 1);
    await flushUpdates();
    expect(await axe(loading.container)).toHaveNoViolations();
    loading.unmount();

    (getFormattedPatientById as jest.Mock).mockRejectedValue(
      failedRequest(500),
    );
    const failed = renderBedPage(PATIENT);
    await screen.findByTestId('bed-panel-error-test-id');
    await settleQueries(failed.client);
    await flushUpdates();
    expect(await axe(failed.container)).toHaveNoViolations();
    failed.unmount();

    const invalid = renderBedPage(
      `${toAppPath('/ward-management/beds/bed')}/abc`,
    );
    await screen.findByText('The link is not valid.');
    await settleQueries(invalid.client);
    await flushUpdates();
    expect(await axe(invalid.container)).toHaveNoViolations();
  });

  it('BM-BED-43: tagged beds with a legend of tag colours (available and occupied) have no violations', async () => {
    serve([
      availableBed(1, { roomName: 'R', bedTagMaps: [tagMap('Lost')] }),
      occupiedBed(2, patientRef('P1'), {
        roomName: 'R',
        bedTagMaps: [tagMap('Isolation', 2)],
      }),
    ]);
    const { container, client } = renderBedPage(PATIENT, {
      config: {
        colorForTags: [
          { name: 'LOST_KEY', color: '#ff0000' },
          { name: 'ISOLATION_KEY', color: '#003366' },
        ],
      },
    });
    await screen.findByRole('button', { name: /Tags: Lost/ });
    await settleQueries(client);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BM-BED-43: the tablet accordion has no violations', async () => {
    const original = window.matchMedia;
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: query === TABLET_QUERY,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    })) as unknown as typeof window.matchMedia;
    try {
      const { container, client } = renderBedPage(`${PATIENT}&bed=7`);
      await screen.findByRole('button', { name: 'Patient and bed details' });
      await screen.findByText('Jane Doe');
      await settleQueries(client);
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      window.matchMedia = original;
    }
  });

  it('BM-BED-43: the list loading, error, not-configured and sorted states have no violations', async () => {
    mockRoomList.mockReturnValue(new Promise(() => undefined));
    const loading = renderBedPage(PATIENT, {
      extra: <ListMode />,
      config: HANDLER,
    });
    await screen.findByTestId('bed-list-test-id-skeleton');
    await settleQueries(loading.client, 1);
    expect(await axe(loading.container)).toHaveNoViolations();
    loading.unmount();

    mockRoomList.mockRejectedValue(failedRequest(500));
    const failed = renderBedPage(PATIENT, {
      extra: <ListMode />,
      config: HANDLER,
    });
    await screen.findByRole('button', { name: 'Retry' });
    await settleQueries(failed.client);
    expect(await axe(failed.container)).toHaveNoViolations();
    failed.unmount();

    const unconfigured = renderBedPage(PATIENT, { extra: <ListMode /> });
    await screen.findByText('The list view is not configured.');
    await settleQueries(unconfigured.client);
    expect(await axe(unconfigured.container)).toHaveNoViolations();
    unconfigured.unmount();

    mockRoomList.mockResolvedValue({
      headings: ['Bed', 'Name'],
      rows: [
        { Bed: 'G1', Name: 'Bob' },
        { Bed: 'G2', Name: 'Alice' },
      ],
    });
    const sorted = renderBedPage(PATIENT, {
      extra: <ListMode />,
      config: HANDLER,
    });
    await userEvent.click(await screen.findByRole('button', { name: /Name/ }));
    await settleQueries(sorted.client);
    expect(await axe(sorted.container)).toHaveNoViolations();
  });
});
