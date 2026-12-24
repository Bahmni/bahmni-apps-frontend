// Lives here, not in a component folder, on purpose: it runs axe on the Transfer and Discharge flow across two
// folders (`TransferDialog` and `DischargeDialog`) and the shared ADT button and banner widgets.
// No single component folder owns it; see `README.md` in this folder. Do not copy it into the component folders.
import { AdtActionButtons, PendingAssignmentBanner } from '@bahmni/widgets';
import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import type { ComponentProps } from 'react';
import { DischargeDialog } from '../DischargeDialog';
import { TransferDialog } from '../TransferDialog';

const from = {
  bedId: 6,
  bedNumber: 'G2',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};
const to = {
  bedId: 8,
  bedNumber: 'G4',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};
const bed = {
  bedId: 7,
  bedNumber: 'G3',
  wardUuid: 'w1',
  wardName: 'General Ward',
  roomName: 'General Ward Room-1',
};

// `region` is off: the dialogs are rendered outside the app shell, whose landmarks the real page provides.
const axeResults = () =>
  axe(document.body, { rules: { region: { enabled: false } } });

const transferProps: ComponentProps<typeof TransferDialog> = {
  open: true,
  from,
  to,
  patientName: 'ZZ SpikeOne',
  conceptName: 'Adt Notes',
  noteState: 'ready',
  noteText: '',
  isPending: false,
  onNoteChange: jest.fn(),
  onSubmit: jest.fn(),
  onCancel: jest.fn(),
};

const dischargeProps: ComponentProps<typeof DischargeDialog> = {
  open: true,
  bed,
  patientName: 'ZZ SpikeOne',
  conceptName: 'Adt Notes',
  noteState: 'ready',
  noteText: '',
  isPending: false,
  onNoteChange: jest.fn(),
  onSubmit: jest.fn(),
  onCancel: jest.fn(),
};

describe('transfer and discharge dialogs: accessibility', () => {
  it.each([
    ['Patient Movement idle', <TransferDialog key="t1" {...transferProps} />],
    [
      'Patient Movement in flight',
      <TransferDialog key="t2" {...transferProps} isPending />,
    ],
    [
      'Patient Movement notes unavailable',
      <TransferDialog key="t3" {...transferProps} noteState="unavailable" />,
    ],
    [
      'Discharge Summary idle',
      <DischargeDialog key="d1" {...dischargeProps} />,
    ],
    [
      'Discharge Summary in flight',
      <DischargeDialog key="d2" {...dischargeProps} isPending />,
    ],
    [
      'Discharge Summary notes unavailable',
      <DischargeDialog key="d3" {...dischargeProps} noteState="unavailable" />,
    ],
    [
      'pending-move banner',
      <PendingAssignmentBanner
        key="b1"
        id="pending-move-banner"
        bedNumber="G4"
        messageKey="INPATIENT_XFER_PARTIAL_FAILURE"
        messageValues={{ bedNumber: 'G4', currentBedNumber: 'G2' }}
        retryKey="INPATIENT_XFER_RETRY_ASSIGN"
        dismissKey="INPATIENT_XFER_DISMISS"
        isPending={false}
        onRetry={jest.fn()}
        onDismiss={jest.fn()}
      />,
    ],
    [
      'ADT row with a pending sibling',
      <AdtActionButtons
        key="a1"
        controls={{
          enabled: false,
          reason: null,
          showVisitCheckError: false,
        }}
        isPending={false}
        onAdmit={jest.fn()}
        onRetryVisitCheck={jest.fn()}
        transfer={{ onClick: jest.fn(), enabled: false, isPending: true }}
        discharge={{ onClick: jest.fn(), enabled: false }}
      />,
    ],
  ])(
    'BM-XFER-23, BM-DISCH-18: %s has no axe violations',
    async (_label, ui) => {
      const { container } = render(ui);
      expect(await axeResults()).toHaveNoViolations();
      expect(container).toBeTruthy();
    },
  );
});
