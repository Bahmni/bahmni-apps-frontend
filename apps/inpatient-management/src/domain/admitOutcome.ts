import {
  ADMIT_CONFIG_ERROR_KEYS,
  ADMIT_ERROR_TITLE_KEY,
  ADMIT_TITLE_KEYS,
  ADMISSION_ENCOUNTER_TYPE,
} from '../constants/admit';
import type {
  AdmitChainInput,
  AdmitOutcome,
  PendingAssignment,
} from './admitTypes';

type Translate = (key: string, options?: Record<string, unknown>) => string;

export interface AdmitMessage {
  type: 'error' | 'warning' | 'success' | 'info';
  titleKey: string;
  message: string;
}

/** The bed and patient an input works on: the snapshot of an admit, the saved assignment of a retry. */
export const targetOf = (
  input: AdmitChainInput,
): Omit<PendingAssignment, 'encounterUuid'> =>
  input.mode === 'admit'
    ? { patientUuid: input.patientUuid, ...input.selectedBed }
    : input.pending;

const successMessages = (
  outcome: Extract<AdmitOutcome, { kind: 'success' }>,
  input: AdmitChainInput,
  bedNumber: string,
  visitType: string | undefined,
  t: Translate,
): AdmitMessage[] => [
  ...(input.mode === 'admit' && input.infoToastAfterConvert
    ? [
        {
          type: 'info' as const,
          titleKey: ADMIT_TITLE_KEYS.info,
          message: t('MESSAGE_AUTO_CONVERT_TO_IPD_VISIT', { visitType }),
        },
      ]
    : []),
  outcome.bedConflict
    ? {
        type: 'warning',
        titleKey: ADMIT_TITLE_KEYS.warning,
        message: t('INPATIENT_ADMIT_BED_CONFLICT_WARNING', { bedNumber }),
      }
    : {
        type: 'success',
        titleKey: ADMIT_TITLE_KEYS.success,
        message: t('INPATIENT_ADMIT_BED_ASSIGNED', { bedNumber }),
      },
];

/** The notifications of an outcome, in the order they are raised (contract section 6); success and info time out, the rest stay. */
export const describeAdmitOutcome = (
  outcome: AdmitOutcome,
  input: AdmitChainInput,
  defaultVisitType: string | undefined,
  t: Translate,
): AdmitMessage[] => {
  const { bedNumber } = targetOf(input);
  if (outcome.kind === 'config-error') {
    return [
      {
        type: 'error',
        titleKey: ADMIT_ERROR_TITLE_KEY,
        message: t(ADMIT_CONFIG_ERROR_KEYS[outcome.code], {
          encounterType: ADMISSION_ENCOUNTER_TYPE,
        }),
      },
    ];
  }
  if (outcome.kind === 'partial') {
    return [
      {
        type: 'error',
        titleKey: ADMIT_ERROR_TITLE_KEY,
        message: t('INPATIENT_ADMIT_PARTIAL_FAILURE', { bedNumber }),
      },
    ];
  }
  if (outcome.kind === 'bed-taken') {
    return [
      {
        type: 'error',
        titleKey: ADMIT_ERROR_TITLE_KEY,
        message:
          outcome.occupantIdentifier === null
            ? t('INPATIENT_ADMIT_BED_MARKED_OCCUPIED')
            : t('SELECT_AVAILABLE_BED_DEFAULT_MESSAGE', {
                identifier: outcome.occupantIdentifier,
              }),
      },
    ];
  }
  return successMessages(outcome, input, bedNumber, defaultVisitType, t);
};
