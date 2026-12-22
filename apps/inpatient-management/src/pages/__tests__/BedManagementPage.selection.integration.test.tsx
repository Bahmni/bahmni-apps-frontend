import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { failedRequest } from '../../components/WardView/__tests__/wardViewFixtures';
import { BED_ANNOUNCEMENT_TEST_ID } from '../../constants/bed';
import { INPATIENT_ROUTES, buildBedsPath } from '../../constants/routes';
import {
  toBedResponse,
  toDetailResponse,
} from '../../domain/__tests__/apiFixtures';
import { toAppPath } from '../../domain/navigation';
import { occupiedBed, patientRef, setTestLanguage } from './bedPageFixtures';
import {
  P2,
  SCOPE,
  arrangeBedServices,
  bed,
  bedDetails,
  mockBedDetails,
  mockDetail,
  patientUrl,
} from './bedPageServices';
import { renderBedPage as renderPage } from './renderBedPage';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
  getSqlSearchRows: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
}));

beforeEach(arrangeBedServices);
afterEach(async () => {
  jest.clearAllMocks();
  await setTestLanguage('en');
});

describe('BedManagementPage wiring: bed selection', () => {
  it('DEF-BED-17, BM-BED-19: on /beds/bed/9 the ward and room are derived and bed 9 is selected and current', async () => {
    renderPage(toAppPath(buildBedsPath({ bedId: 9 })));

    const button = await bed(/Bed G9/);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAttribute('aria-current', 'true');
  });

  it('BM-BED-52: a patient link loaded with ?bed=7 selects bed 7 without a click', async () => {
    renderPage(patientUrl('P1', `${SCOPE}&bed=7`));

    expect(await bed(/Bed G7/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Bed G2/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('DEF-BED-27, BM-BED-14, BM-BED-60: clicking the occupied bed of another patient switches the route, shows that patient with the bed selected and current, and announces it; Back announces nothing', async () => {
    const probe = renderPage(patientUrl('P1', SCOPE));
    await userEvent.click(await bed(/Bed G8/));

    expect(probe.url).toBe(patientUrl('P2', SCOPE));
    await waitFor(() =>
      expect(screen.getByTestId(BED_ANNOUNCEMENT_TEST_ID)).toHaveTextContent(
        'Now showing patient Name P2',
      ),
    );
    await waitFor(() =>
      expect(
        screen.getByText('Patient Name:', { selector: 'dt' })
          .nextElementSibling,
      ).toHaveTextContent('Name P2'),
    );
    const announced = screen.getByText('Now showing patient Name P2');
    // The announcement is an <output>, which exposes the live status role without an explicit role attribute.
    expect(screen.getByRole('status')).toBe(announced);
    expect(announced).toHaveClass('cds--visually-hidden');
    const switched = await bed(/Bed G8/);
    expect(switched).toHaveAttribute('aria-pressed', 'true');
    expect(switched).toHaveAttribute('aria-current', 'true');

    act(() => void probe.navigate(-1));
    await waitFor(() => expect(probe.url).toBe(patientUrl('P1', SCOPE)));
    expect(screen.getByTestId(BED_ANNOUNCEMENT_TEST_ID)).toBeEmptyDOMElement();
  });

  it('BM-BED-60: a deep link to a patient announces nothing, and in Spanish the announcement is Spanish', async () => {
    const deepLink = renderPage(patientUrl('P2', SCOPE));
    await bed(/Bed G8/);
    expect(screen.getByTestId(BED_ANNOUNCEMENT_TEST_ID)).toBeEmptyDOMElement();
    deepLink.unmount();

    await setTestLanguage('es');
    renderPage(patientUrl('P1', SCOPE));
    await userEvent.click(await bed(/Cama G8/));
    await waitFor(() =>
      expect(screen.getByTestId(BED_ANNOUNCEMENT_TEST_ID)).toHaveTextContent(
        'Mostrando al paciente Name P2',
      ),
    );
  });

  it('BM-BED-60: when the occupant has no name the announcement uses the identifier', async () => {
    mockDetail.mockResolvedValue(
      toDetailResponse({
        uuid: 'W-GEN',
        name: 'General Ward',
        totalBeds: 2,
        occupiedBeds: 2,
        bedLayouts: [
          occupiedBed(2, patientRef('P1'), { roomName: 'Room-1' }),
          occupiedBed(
            8,
            patientRef('P2', { name: null, identifier: 'ABC200002' }),
            {
              roomName: 'Room-1',
            },
          ),
        ],
      }),
    );
    renderPage(patientUrl('P1', SCOPE));
    await userEvent.click(await bed(/Bed G8/));

    await waitFor(() =>
      expect(screen.getByTestId(BED_ANNOUNCEMENT_TEST_ID)).toHaveTextContent(
        'Now showing patient ABC200002',
      ),
    );
  });

  it('DEF-BED-26, BM-BED-17, BM-BED-64: the own bed is selected again after showing another room and coming back', async () => {
    renderPage(patientUrl('P1'));
    expect(await bed(/Bed G2/)).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(
      await screen.findByTestId('room-button-room-2-test-id'),
    );
    expect(await bed(/Bed H20/)).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: /Bed G2/ })).toBeNull();

    await userEvent.click(screen.getByTestId('room-button-room-1-test-id'));
    const own = await bed(/Bed G2/);
    expect(own).toHaveAttribute('aria-pressed', 'true');
    expect(own).toHaveAttribute('aria-current', 'true');
  });

  it('BM-BED-50: a patient whose bed is in another ward shows that ward and room with the bed current and selected', async () => {
    renderPage(patientUrl('P3'));

    const own = await bed(/Bed G30/);
    expect(own).toHaveAttribute('aria-pressed', 'true');
    expect(own).toHaveAttribute('aria-current', 'true');
  });

  it('FR-BED-025: a failed ward detail shows the error panel and no bed grid', async () => {
    mockDetail.mockRejectedValue(failedRequest(500));
    renderPage(patientUrl('P1', SCOPE));

    expect(
      await screen.findByTestId('ward-detail-error-test-id'),
    ).toBeVisible();
    expect(screen.queryByTestId('bed-grid-test-id')).not.toBeInTheDocument();
  });
});

describe('BedManagementPage wiring: details panel', () => {
  it('BM-BED-11: clicking an occupied bed without patient context opens the bed route and shows its occupant in Patient Details', async () => {
    mockBedDetails.mockImplementation((bedId: number) =>
      Promise.resolve(
        toBedResponse(bedDetails(bedId, { patients: bedId === 8 ? [P2] : [] })),
      ),
    );
    const probe = renderPage(`${toAppPath(INPATIENT_ROUTES.beds)}${SCOPE}`);
    await userEvent.click(await bed(/Bed G8/));

    expect(probe.url).toBe(`${toAppPath(buildBedsPath({ bedId: 8 }))}${SCOPE}`);
    expect(await screen.findByText('Name P2')).toBeInTheDocument();
    expect(screen.getByText('ABC-P2')).toBeInTheDocument();
  });

  it('BM-BED-21: a route bed that is not in the displayed room selects no bed, keeps the occupant in Patient Details and leaves Bed Details blank', async () => {
    mockBedDetails.mockResolvedValue(
      toBedResponse(bedDetails(8, { patients: [P2] })),
    );
    renderPage(
      `${toAppPath(buildBedsPath({ bedId: 8 }))}?ward=W-GEN&room=Room-2`,
    );

    expect(await screen.findByText('Name P2')).toBeInTheDocument();
    (await screen.findAllByRole('button', { name: /^Bed / })).forEach(
      (button) => expect(button).toHaveAttribute('aria-pressed', 'false'),
    );
    expect(
      screen.getByText('Room / Bed#:', { selector: 'dt' }).nextElementSibling,
    ).toBeEmptyDOMElement();
    expect(
      screen.queryByText('Select a bed to see its details.'),
    ).not.toBeInTheDocument();
  });

  it('BM-BED-47: the whole page is in Spanish with no raw key', async () => {
    await setTestLanguage('es');
    renderPage(patientUrl('P1', `${SCOPE}&bed=7`));

    expect(
      await screen.findByRole('toolbar', { name: 'Camas en Room-1' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Detalles del paciente'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Estado:', { selector: 'dt' }).nextElementSibling,
    ).toHaveTextContent('Disponible');
    expect(document.body).not.toHaveTextContent(
      /\b[A-Z][A-Z0-9]*(_[A-Z0-9]+)+\b/,
    );
  });
});
