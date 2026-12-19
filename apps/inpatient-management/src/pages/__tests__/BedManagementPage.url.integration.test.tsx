import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BED_ANNOUNCEMENT_TEST_ID } from '../../constants/bed';
import { INPATIENT_ROUTES, buildBedsPath } from '../../constants/routes';
import { toAppPath } from '../../domain/navigation';
import { availableBed, setTestLanguage, tagMap } from './bedPageFixtures';
import {
  SCOPE,
  arrangeBedServices,
  bed,
  mockBedDetails,
  mockDetail,
  patientUrl,
} from './bedPageServices';
import { renderBedPage as renderPage } from './renderBedPage';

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

describe('BedManagementPage wiring: URL and keyboard', () => {
  it('BM-BED-10: from a bed route whose ward and room come from the bed, selecting another bed writes them into the URL', async () => {
    const probe = renderPage(toAppPath(buildBedsPath({ bedId: 9 })));
    await userEvent.click(await bed(/Bed G7/));

    expect(probe.url).toBe(
      `${toAppPath(buildBedsPath({ bedId: 7 }))}?ward=W-GEN&room=Room-1`,
    );
  });

  it('DEF-BED-01, BM-BED-42: a bed chosen with the keyboard keeps focus after the navigation completes', async () => {
    const probe = renderPage(patientUrl('P1', SCOPE));
    const target = await bed(/Bed G7/);
    target.focus();
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(probe.url).toContain('bed=7'));
    expect(screen.getByRole('button', { name: /Bed G7/ })).toBe(target);
    expect(target).toHaveFocus();
  });

  it('BM-BED-53: an invalid ?bed= is ignored: the own bed stays selected, no error is shown and no bed is requested', async () => {
    renderPage(patientUrl('P1', `${SCOPE}&bed=abc`));

    expect(await bed(/Bed G2/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('bed-panel-error-test-id')).toBeNull();
    expect(mockBedDetails).not.toHaveBeenCalled();
  });

  it('BM-BED-37: the configured tag colours reach the legend and the beds, and "Current bed" appears only when a bed or patient is in context', async () => {
    mockDetail.mockResolvedValue({
      uuid: 'W-GEN',
      name: 'General Ward',
      totalBeds: 1,
      occupiedBeds: 0,
      bedLayouts: [
        availableBed(7, { roomName: 'Room-1', bedTagMaps: [tagMap('Lost')] }),
      ],
    });
    const config = { colorForTags: [{ name: 'LOST_KEY', color: '#ff0000' }] };
    const none = renderPage(`${toAppPath(INPATIENT_ROUTES.beds)}${SCOPE}`, {
      config,
    });
    const legend = await screen.findByRole('list', { name: 'Legend' });
    expect(within(legend).getByText('Lost')).toBeInTheDocument();
    expect(within(legend).queryByText('Current bed')).toBeNull();
    expect(
      (await bed(/Tags: Lost/)).parentElement?.style.getPropertyValue(
        '--bed-tag-color',
      ),
    ).toBe('#ff0000');
    none.unmount();

    renderPage(patientUrl('P1', SCOPE), { config });
    expect(
      await within(
        await screen.findByRole('list', { name: 'Legend' }),
      ).findByText('Current bed'),
    ).toBeInTheDocument();
  });
});

describe('BedManagementPage wiring: clicks without a patient switch', () => {
  it('BM-BED-60: a click that keeps the patient announces nothing, and clicking the selected bed again announces nothing either', async () => {
    renderPage(patientUrl('P1', SCOPE));
    await userEvent.click(await bed(/Bed G7/));

    expect(screen.getByTestId(BED_ANNOUNCEMENT_TEST_ID)).toBeEmptyDOMElement();
    await userEvent.click(screen.getByRole('button', { name: /Bed G7/ }));
    expect(screen.getByTestId(BED_ANNOUNCEMENT_TEST_ID)).toBeEmptyDOMElement();
  });

  it('shows the grid with the defaults and a disabled list toggle while the deployment config is not available', async () => {
    renderPage(patientUrl('P1', SCOPE), { config: null });

    expect(await bed(/Bed G7/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'The list view is not configured.' }),
    ).toBeDisabled();
  });
});
