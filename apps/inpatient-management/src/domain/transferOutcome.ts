import {
  TRANSFER_ENCOUNTER_TYPE,
  XFER_TITLE_KEYS,
} from '../constants/transferDischarge';
import type { TransferMutationInput, TransferOutcome } from './transferTypes';

type Translate = (key: string, options?: Record<string, unknown>) => string;

export interface AdtMessage {
  type: 'success' | 'error' | 'warning';
  titleKey: string;
  message: string;
}

const targetBedNumber = (input: TransferMutationInput): string =>
  input.mode === 'transfer' ? input.to.bedNumber : input.pending.toBedNumber;

/** The notifications of a transfer outcome, in the order they are raised (spec 007 section 5.5, FR-XFER-006/011). */
export const describeTransferOutcome = (
  outcome: TransferOutcome,
  input: TransferMutationInput,
  t: Translate,
): AdtMessage[] => {
  const bedNumber = targetBedNumber(input);
  switch (outcome.kind) {
    case 'success':
      return [
        outcome.bedConflict
          ? {
              type: 'warning',
              titleKey: XFER_TITLE_KEYS.warning,
              message: t('INPATIENT_XFER_BED_CONFLICT_WARNING', { bedNumber }),
            }
          : {
              type: 'success',
              titleKey: XFER_TITLE_KEYS.success,
              message: t('INPATIENT_XFER_BED_ASSIGNED', { bedNumber }),
            },
      ];
    case 'no-active-visit':
      return [
        {
          type: 'error',
          titleKey: XFER_TITLE_KEYS.error,
          message: t('NO_ACTIVE_VISIT_MESSAGE'),
        },
      ];
    case 'visit-check-failed':
      return [
        {
          type: 'error',
          titleKey: XFER_TITLE_KEYS.error,
          message: t('INPATIENT_DISCH_VISIT_CHECK_FAILED'),
        },
      ];
    case 'bed-taken':
      return [
        {
          type: 'error',
          titleKey: XFER_TITLE_KEYS.error,
          message: outcome.occupantIdentifier
            ? t('SELECT_AVAILABLE_BED_DEFAULT_MESSAGE', {
                identifier: outcome.occupantIdentifier,
              })
            : t('INPATIENT_ADMIT_BED_MARKED_OCCUPIED'),
        },
      ];
    case 'partial': {
      const message = t('INPATIENT_XFER_PARTIAL_FAILURE', {
        bedNumber: outcome.pending.toBedNumber,
        currentBedNumber: outcome.pending.fromBedNumber,
      });
      return [
        {
          type: 'error',
          titleKey: XFER_TITLE_KEYS.error,
          message: outcome.serverMessage
            ? `${message} (${outcome.serverMessage})`
            : message,
        },
      ];
    }
    case 'config-error':
      return [
        {
          type: 'error',
          titleKey: XFER_TITLE_KEYS.error,
          message:
            outcome.code === 'ENCOUNTER_TYPE_MISSING'
              ? t('INPATIENT_XFER_ENCOUNTER_TYPE_MISSING', {
                  encounterType: TRANSFER_ENCOUNTER_TYPE,
                })
              : t('INPATIENT_ADMIT_VISIT_TYPE_UNKNOWN'),
        },
      ];
  }
};
