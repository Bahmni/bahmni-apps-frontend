import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TABLET_QUERY } from '../../../constants/bed';
import { INPATIENT_ROUTES } from '../../../constants/routes';
import { toAppPath } from '../../../domain/navigation';
import { setTestLanguage } from '../../../pages/__tests__/bedPageFixtures';
import { failedRequest } from '../../WardView/__tests__/wardViewFixtures';
import {
  SCOPE,
  arrangePanelServices,
  bedUrl,
  demographics,
  mockBedDetails,
  mockDemographics,
  mockPrivileges,
  patientUrl,
  renderPanel,
  valueOf,
} from './panelFixtures';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
}));
jest.mock('../../../services/ward', () => ({
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
}));
jest.mock('../../../services/bed', () => ({
  getBedDetails: jest.fn(),
  getBedByPatient: jest.fn(),
}));

beforeEach(arrangePanelServices);
afterEach(async () => {
  jest.clearAllMocks();
  await setTestLanguage('en');
});

describe('BedDetailsPanel', () => {
  it('BM-BED-22: shows the patient rows with the legacy labels, "Male" for M and nothing for another code', async () => {
    const { unmount } = renderPanel(patientUrl());

    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();
    expect(valueOf('Patient ID:')).toHaveTextContent('ABC100001');
    expect(valueOf('Patient Name:')).toHaveTextContent('Jane Doe');
    expect(valueOf('Gender:')).toHaveTextContent('Male');
    unmount();

    mockDemographics.mockResolvedValue(demographics({ gender: 'unknown' }));
    renderPanel(patientUrl());
    await screen.findByText('Jane Doe');
    expect(valueOf('Gender:')).toBeEmptyDOMElement();
  });

  it('DEF-BED-04, DEF-BED-06, BM-BED-23: a selected bed fills Department, Location, Room / Bed#, a translated Status and tags sorted by name; no tags shows "No tags"', async () => {
    const { unmount } = renderPanel(patientUrl(`${SCOPE}&bed=7`));

    expect(await screen.findByText('G7')).toBeInTheDocument();
    expect(valueOf('Department:')).toHaveTextContent('General Ward');
    expect(valueOf('Location:')).toHaveTextContent('R');
    expect(valueOf('Room / Bed#')).toHaveTextContent('G7');
    expect(valueOf('Status:')).toHaveTextContent('Available');
    expect(valueOf('Status:')).not.toHaveTextContent('AVAILABLE');
    expect(
      within(valueOf('Tags:'))
        .getAllByText(/^(ICU|Oxygen)$/)
        .map((tag) => tag.textContent),
    ).toEqual(['ICU', 'Oxygen']);
    unmount();

    renderPanel(patientUrl(`${SCOPE}&bed=1`));
    expect(await screen.findByText('No tags')).toBeInTheDocument();
  });

  it('DEF-BED-25, BM-BED-24, BM-BED-56: with no bed the Bed Details show the select-a-bed hint, with or without a patient (Patient Details stay); a free bed on the bed route shows "No patient selected." and no hint', async () => {
    const { unmount } = renderPanel(toAppPath(INPATIENT_ROUTES.beds));
    expect(
      await screen.findByText('Select a bed to see its details.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Patient Details')).toBeInTheDocument();
    expect(screen.getByText('Bed Details')).toBeInTheDocument();
    unmount();

    const withPatient = renderPanel(patientUrl());
    await screen.findByText('Jane Doe');
    expect(valueOf('Room / Bed#')).toBeEmptyDOMElement();
    expect(
      screen.getByText('Select a bed to see its details.'),
    ).toBeInTheDocument();
    withPatient.unmount();

    renderPanel(bedUrl(7));
    expect(await screen.findByText('No patient selected.')).toBeInTheDocument();
    await waitFor(() => expect(valueOf('Room / Bed#')).toHaveTextContent('G7'));
    expect(
      screen.queryByText('Select a bed to see its details.'),
    ).not.toBeInTheDocument();
  });

  it('BM-BED-25: demographics show skeleton text while loading; an error shows a localized message with Retry that re-requests; a 403 has no Retry', async () => {
    mockDemographics.mockReturnValue(new Promise(() => undefined));
    const loading = renderPanel(patientUrl());
    expect(
      await screen.findByTestId('bed-panel-skeleton-test-id'),
    ).toBeVisible();
    loading.unmount();

    mockDemographics.mockRejectedValue(failedRequest(500));
    const failed = renderPanel(patientUrl());
    expect(
      await screen.findByText(/The server could not complete the request/),
    ).toBeInTheDocument();
    mockDemographics.mockResolvedValue(demographics());
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();
    expect(mockDemographics).toHaveBeenCalledTimes(3);
    failed.unmount();

    mockDemographics.mockRejectedValue(failedRequest(403));
    renderPanel(patientUrl());
    expect(
      await screen.findByText(/You do not have permission/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('BM-BED-25: on the bed route the panel shows the skeleton while the bed loads instead of claiming there is no patient', () => {
    mockBedDetails.mockReturnValue(new Promise(() => undefined));
    renderPanel(bedUrl(7));

    expect(screen.getByTestId('bed-panel-skeleton-test-id')).toBeVisible();
    expect(screen.queryByText('No patient selected.')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Select a bed to see its details.'),
    ).not.toBeInTheDocument();
  });

  it('BM-BED-26: a bed with more than one occupant shows the conflict notice', async () => {
    renderPanel(patientUrl(`${SCOPE}&bed=8`));

    expect(
      await screen.findByText('More than one patient is assigned to this bed.'),
    ).toBeInTheDocument();
    expect(valueOf('Status:')).toHaveTextContent('Occupied');
  });

  it('DEF-BED-21, BM-BED-41: the Edit node is rendered only for the privilege on a selected bed of the bed route; the ADT node whenever provided', async () => {
    const slots = {
      editTagsAction: <span data-testid="edit-slot-test-id">Edit</span>,
      adtActions: <span data-testid="adt-slot-test-id">ADT</span>,
    };
    mockPrivileges.mockReturnValue({
      userPrivileges: [{ uuid: 'p1', name: 'Edit Bed Tags' }],
    });
    const bedRoute = renderPanel(bedUrl(7), slots);
    expect(await screen.findByTestId('edit-slot-test-id')).toBeInTheDocument();
    expect(screen.getByTestId('adt-slot-test-id')).toBeInTheDocument();
    bedRoute.unmount();

    const patientRoute = renderPanel(patientUrl(`${SCOPE}&bed=7`), slots);
    await screen.findByText('G7');
    expect(screen.queryByTestId('edit-slot-test-id')).not.toBeInTheDocument();
    patientRoute.unmount();

    mockPrivileges.mockReturnValue({ userPrivileges: [] });
    renderPanel(bedUrl(7), slots);
    await screen.findByText('G7');
    expect(screen.queryByTestId('edit-slot-test-id')).not.toBeInTheDocument();
  });

  it('BM-BED-20, FR-BED-026: an invalid bed id shows the invalid-input message', async () => {
    renderPanel(`${toAppPath('/ward-management/beds/bed')}/abc`);

    expect(
      await screen.findByText('The link is not valid.'),
    ).toBeInTheDocument();
  });

  it('FR-BED-026: a bed request that fails shows its error in the panel and Retry asks again', async () => {
    mockBedDetails.mockRejectedValueOnce(failedRequest(500));
    renderPanel(bedUrl(404));

    expect(
      await screen.findByTestId('bed-panel-error-test-id'),
    ).toHaveTextContent(/The server could not complete the request/);
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(mockBedDetails).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByTestId('bed-panel-error-test-id')).toBeNull(),
    );
  });
});

describe('BedDetailsPanel layout', () => {
  const originalMatchMedia = window.matchMedia;
  const tablet = (query: string) =>
    ({
      matches: query === TABLET_QUERY,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }) as unknown as MediaQueryList;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it('BM-BED-45: below 1024 px the panel is an accordion, expanded when a patient or bed is in context and collapsed without; at desktop width it is a plain section', async () => {
    window.matchMedia = jest.fn().mockImplementation(tablet);
    const withPatient = renderPanel(patientUrl());
    expect(
      await screen.findByRole('button', { name: 'Patient and bed details' }),
    ).toHaveAttribute('aria-expanded', 'true');
    withPatient.unmount();

    const empty = renderPanel(toAppPath(INPATIENT_ROUTES.beds));
    expect(
      await screen.findByRole('button', { name: 'Patient and bed details' }),
    ).toHaveAttribute('aria-expanded', 'false');
    empty.unmount();

    window.matchMedia = originalMatchMedia;
    renderPanel(patientUrl());
    expect(
      await screen.findByRole('region', { name: 'Patient and bed details' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Patient and bed details' }),
    ).not.toBeInTheDocument();
  });
});
