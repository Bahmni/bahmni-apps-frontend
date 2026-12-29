import {
  Button,
  InlineLoading,
  InlineNotification,
} from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import {
  ADMIT_REASON_ID,
  ADMIT_REASON_KEYS,
  ADT_ACTION_IDS,
  ADT_SIBLING_LABEL_KEYS,
  adtTestId,
} from './constants';
import type { AdtActionControls, AdtActionSlot } from './models';
import styles from './styles/AdtActionButtons.module.scss';

export interface AdtActionButtonsProps {
  controls: AdtActionControls;
  isPending: boolean;
  onAdmit: () => void;
  onRetryVisitCheck: () => void;
  transfer?: AdtActionSlot;
  discharge?: AdtActionSlot;
}

const SIBLING_BUTTONS = [
  {
    id: ADT_ACTION_IDS.transfer,
    labelKey: ADT_SIBLING_LABEL_KEYS.transfer,
    slot: 'transfer',
  },
  {
    id: ADT_ACTION_IDS.discharge,
    labelKey: ADT_SIBLING_LABEL_KEYS.discharge,
    slot: 'discharge',
  },
] as const;

/** "Could not check the patient's current visit." with its Retry (FR-ADMIT-006). */
const VisitCheckError = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useTranslation();
  return (
    <div className={styles.visitCheck}>
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        subtitle={t('INPATIENT_ADMIT_VISIT_CHECK_FAILED')}
      />
      <Button kind="ghost" size="sm" onClick={onRetry}>
        {t('INPATIENT_DATA_RETRY')}
      </Button>
    </div>
  );
};

/** Admit, Transfer and Discharge in one wrapping row, the one reason Admit is disabled, and the visit-check error with Retry. */
export const AdtActionButtons = ({
  controls,
  isPending,
  onAdmit,
  onRetryVisitCheck,
  ...slots
}: AdtActionButtonsProps) => {
  const { t } = useTranslation();

  return (
    <>
      <div className={styles.row}>
        <Button
          id={ADT_ACTION_IDS.admit}
          testId={adtTestId(ADT_ACTION_IDS.admit)}
          kind="primary"
          size="lg"
          disabled={!controls.enabled}
          aria-busy={isPending}
          aria-describedby={controls.reason ? ADMIT_REASON_ID : undefined}
          onClick={onAdmit}
        >
          {isPending ? (
            <InlineLoading status="active" description={t('ADMIT_KEY')} />
          ) : (
            t('ADMIT_KEY')
          )}
        </Button>
        {SIBLING_BUTTONS.map(({ id, labelKey, slot }) => (
          <Button
            key={id}
            id={id}
            testId={adtTestId(id)}
            kind="primary"
            size="lg"
            disabled={!slots[slot]?.enabled}
            aria-busy={slots[slot]?.isPending ? 'true' : undefined}
            aria-describedby={slots[slot]?.reasonId}
            onClick={slots[slot]?.onClick}
          >
            {slots[slot]?.isPending ? (
              <InlineLoading status="active" description={t(labelKey)} />
            ) : (
              t(labelKey)
            )}
          </Button>
        ))}
      </div>
      {controls.reason && (
        <p id={ADMIT_REASON_ID} className={styles.reason}>
          {t(ADMIT_REASON_KEYS[controls.reason])}
        </p>
      )}
      {controls.showVisitCheckError && (
        <VisitCheckError onRetry={onRetryVisitCheck} />
      )}
    </>
  );
};
