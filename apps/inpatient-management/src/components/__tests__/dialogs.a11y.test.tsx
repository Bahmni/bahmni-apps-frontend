// Lives here, not in a component folder, on purpose: it runs axe on the Admit flow across several folders (the ADT
// row of `AdtActions`, `AdmitSummaryDialog`, `VisitChangeDialog` and the shared button and banner widgets).
// No single component folder owns it; see `README.md` in this folder. Do not copy it into the component folders.
import { AdtActionButtons, PendingAssignmentBanner } from '@bahmni/widgets';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import type { ComponentProps } from 'react';
import { settleQueries } from '../../__tests__/settle';
import {
  SCOPE,
  bed,
  mockPrivileges,
  patientUrl,
} from '../../pages/__tests__/bedPageServices';
import { renderBedPage } from '../../pages/__tests__/renderBedPage';
import { AdmitSummaryDialog } from '../AdmitSummaryDialog';
import {
  ALL,
  arrangeAdmit,
  config,
} from '../AdtActions/__tests__/admitPageFixtures';
import { VisitChangeDialog } from '../VisitChangeDialog';

const mockAddNotification = jest.fn();

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest.fn(),
  searchConceptByName: jest.fn(),
  getAdmissionLocations: jest.fn(),
  getAdmissionLocationDetail: jest.fn(),
  getBedById: jest.fn(),
  getBedsByPatient: jest.fn(),
  assignBed: jest.fn(),
  getSqlSearchRows: jest.fn(),
  getOpenVisitsByPatient: jest.fn(),
  getVisitSummary: jest.fn(),
  getVisitLocationUUID: jest.fn(),
  createAdtEncounter: jest.fn(),
  endVisitAndCreateAdtEncounter: jest.fn(),
  getVisitTypes: jest.fn(),
}));
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useUserPrivilege: jest.fn(),
  useNotification: () => ({ addNotification: mockAddNotification }),
  useActivePractitioner: () => ({ practitioner: { uuid: 'pr-1' } }),
}));
jest.mock('../../services/loginLocation', () => ({
  readLoginLocationUuid: () => 'login-1',
}));

beforeEach(arrangeAdmit);
afterEach(() => jest.clearAllMocks());

// `region` is off: the fragments are rendered outside the app shell, whose landmarks the real page provides.
const axeResults = () =>
  axe(document.body, { rules: { region: { enabled: false } } });

const summaryProps: ComponentProps<typeof AdmitSummaryDialog> = {
  open: true,
  bed: {
    bedId: 7,
    bedNumber: 'G7',
    wardUuid: 'W-GEN',
    wardName: 'General Ward',
    roomName: 'Room-1',
  },
  patientName: 'ZZ SpikeOne',
  patientId: 'ABC200002',
  conceptName: 'Adt Notes',
  noteState: 'ready',
  noteText: '',
  readmissionNote: null,
  isPending: false,
  onNoteChange: jest.fn(),
  onSubmit: jest.fn(),
  onCancel: jest.fn(),
};

describe('dialogs and banner: accessibility', () => {
  it.each([
    ['idle', {}],
    ['in flight', { isPending: true, noteText: 'Needs isolation' }],
    ['notes loading', { noteState: 'loading' as const }],
    ['notes unavailable', { noteState: 'unavailable' as const }],
    ['with a re-admission note', { readmissionNote: 'discharged' as const }],
  ])(
    'BM-ADMIT-44: the Admit Summary is accessible (%s)',
    async (_state, overrides) => {
      render(<AdmitSummaryDialog {...summaryProps} {...overrides} />);

      expect(await axeResults()).toHaveNoViolations();
    },
  );

  it('BM-ADMIT-44: the Visit change dialog is accessible', async () => {
    render(
      <VisitChangeDialog
        open
        visitType="OPD"
        defaultVisitType="IPD"
        onYes={jest.fn()}
        onContinue={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(await axeResults()).toHaveNoViolations();
  });

  it('BM-ADMIT-44: the ADT row is accessible while the visit check has failed, with its Retry', async () => {
    render(
      <AdtActionButtons
        controls={{ enabled: false, reason: null, showVisitCheckError: true }}
        isPending={false}
        onAdmit={jest.fn()}
        onRetryVisitCheck={jest.fn()}
      />,
    );

    expect(await axeResults()).toHaveNoViolations();
  });

  it('BM-ADMIT-44: the pending-assignment banner is accessible', async () => {
    render(
      <PendingAssignmentBanner
        bedNumber="G7"
        isPending={false}
        onRetry={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    expect(await axeResults()).toHaveNoViolations();
  });

  it('BM-ADMIT-44: the ADT row is accessible enabled, with no bed selected and without the write privileges', async () => {
    const enabled = renderBedPage(patientUrl('P4', SCOPE), {
      config: config('#'),
    });
    await userEvent.click(await bed(/Bed G7/));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Admit' })).toBeEnabled(),
    );
    await settleQueries(enabled.client);
    expect(await axeResults()).toHaveNoViolations();
    enabled.unmount();

    const noBed = renderBedPage(patientUrl('P4', SCOPE), {
      config: config('#'),
    });
    await bed(/Bed G7/);
    await settleQueries(noBed.client);
    expect(await axeResults()).toHaveNoViolations();
    noBed.unmount();

    mockPrivileges.mockReturnValue({
      userPrivileges: ALL.slice(0, 1).map((name) => ({ name })),
    });
    const limited = renderBedPage(patientUrl('P4', SCOPE), {
      config: config('#'),
    });
    await bed(/Bed G7/);
    await settleQueries(limited.client);
    expect(await axeResults()).toHaveNoViolations();
    limited.unmount();
  });
});
