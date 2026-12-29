import { describeTransferOutcome } from '../transferOutcome';
import type { TransferMutationInput, TransferOutcome } from '../transferTypes';

type Translate = (key: string, options?: Record<string, unknown>) => string;

const t: Translate = (key, values) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

const input: TransferMutationInput = {
  mode: 'transfer',
  patientUuid: 'p1',
  from: {
    bedId: 6,
    bedNumber: 'G2',
    wardUuid: 'w1',
    wardName: 'General Ward',
    roomName: 'General Ward Room-1',
  },
  to: {
    bedId: 7,
    bedNumber: 'G3',
    wardUuid: 'w1',
    wardName: 'General Ward',
    roomName: 'General Ward Room-1',
  },
  noteText: '',
  noteConcept: null,
};

describe('describeTransferOutcome', () => {
  it('BM-XFER-11: a partial failure is one error notification naming both beds and never a success', () => {
    const outcome: TransferOutcome = {
      kind: 'partial',
      pending: {
        patientUuid: 'p1',
        encounterUuid: 'e1',
        toBedId: 7,
        toBedNumber: 'G3',
        toWardUuid: 'w1',
        fromBedId: 6,
        fromBedNumber: 'G2',
        fromWardUuid: 'w1',
      },
    };

    const notifications = describeTransferOutcome(outcome, input, t);

    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).toContain(
      'INPATIENT_XFER_PARTIAL_FAILURE',
    );
    expect(notifications[0].message).toContain('"bedNumber":"G3"');
    expect(notifications[0].message).toContain('"currentBedNumber":"G2"');
  });

  it('BM-XFER-19: a post-assign conflict replaces the success with a warning', () => {
    const notifications = describeTransferOutcome(
      { kind: 'success', encounterUuid: 'e1', bedConflict: true },
      input,
      t,
    );

    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('warning');
    expect(notifications[0].message).toContain(
      'INPATIENT_XFER_BED_CONFLICT_WARNING',
    );
  });

  it('BM-XFER-07: a bed blocked only by its layout status names no occupant and uses the marked-occupied message', () => {
    const [notification] = describeTransferOutcome(
      { kind: 'bed-taken', occupantIdentifier: null },
      input,
      t,
    );

    expect(notification.message).toBe('INPATIENT_ADMIT_BED_MARKED_OCCUPIED');
  });

  it('BM-XFER-27: no open visit is an error with the no-active-visit text', () => {
    const [notification] = describeTransferOutcome(
      { kind: 'no-active-visit' },
      input,
      t,
    );

    expect(notification.type).toBe('error');
    expect(notification.message).toBe('NO_ACTIVE_VISIT_MESSAGE');
  });
});
