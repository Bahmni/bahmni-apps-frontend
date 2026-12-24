import {
  DISCHARGE_ENCOUNTER_TYPE,
  DISCH_TITLE_KEYS,
} from '../constants/transferDischarge';
import type { AdtMessage } from './transferOutcome';
import type { DischargeOutcome } from './transferTypes';

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** The notifications of a discharge outcome (spec 007 section 5.5, FR-DISCH-005/007/009). */
export const describeDischargeOutcome = (
  outcome: DischargeOutcome,
  t: Translate,
): AdtMessage[] => {
  const error = (message: string): AdtMessage[] => [
    { type: 'error', titleKey: DISCH_TITLE_KEYS.error, message },
  ];
  switch (outcome.kind) {
    case 'success':
      return [
        {
          type: 'success',
          titleKey: DISCH_TITLE_KEYS.success,
          message: t('SUCCESSFULLY_DISCHARGED_MESSAGE', {
            bed: outcome.bedNumber,
          }),
        },
      ];
    case 'already-released':
      return error(t('INPATIENT_DISCH_ALREADY_RELEASED'));
    case 'config-error':
      return error(
        t('INPATIENT_DISCH_ENCOUNTER_TYPE_MISSING', {
          encounterType: DISCHARGE_ENCOUNTER_TYPE,
        }),
      );
  }
};
