import { describeDischargeOutcome } from '../dischargeOutcome';
import type { DischargeOutcome } from '../transferTypes';

type Translate = (key: string, options?: Record<string, unknown>) => string;

const t: Translate = (key, values) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

describe('describeDischargeOutcome', () => {
  it('BM-DISCH-09, BM-DISCH-11: each failure kind carries its own message key and an error type', () => {
    const cases: Array<[DischargeOutcome, string]> = [
      [{ kind: 'already-released' }, 'INPATIENT_DISCH_ALREADY_RELEASED'],
      [
        { kind: 'config-error', code: 'ENCOUNTER_TYPE_MISSING' },
        'INPATIENT_DISCH_ENCOUNTER_TYPE_MISSING',
      ],
    ];

    cases.forEach(([outcome, key]) => {
      const [notification] = describeDischargeOutcome(outcome, t);
      expect(notification.type).toBe('error');
      expect(notification.message).toContain(key);
    });
  });

  it('BM-DISCH-19: the success message names the bed captured in the outcome, not a live value', () => {
    const [notification] = describeDischargeOutcome(
      {
        kind: 'success',
        encounterUuid: 'e1',
        visitUuid: 'v1',
        bedNumber: 'G3',
      },
      t,
    );

    expect(notification.type).toBe('success');
    expect(notification.message).toBe(
      'SUCCESSFULLY_DISCHARGED_MESSAGE:{"bed":"G3"}',
    );
  });
});
