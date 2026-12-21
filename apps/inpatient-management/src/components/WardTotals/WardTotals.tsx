import { StatSummary } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { getWardTotals } from '../../domain/wardRoomSelection';
import type { AdmissionLocationDetail } from '../../types/ward';
import styles from './styles/WardTotals.module.scss';

interface WardTotalsProps {
  detail: Pick<AdmissionLocationDetail, 'totalBeds' | 'occupiedBeds'>;
}

/** Non-interactive totals of the selected ward: numbers and words are separate texts (FR-WARD-028). */
export const WardTotals = ({ detail }: WardTotalsProps) => {
  const { t } = useTranslation();
  const { total, available, occupied } = getWardTotals(detail);

  return (
    <StatSummary
      ariaLabel={t('INPATIENT_WARD_TOTALS_ARIA')}
      className={styles.totals}
      testId="ward-totals-test-id"
      headline={{ label: t('TOTAL_BEDS_KEY'), value: total }}
      stats={[
        { value: available, label: t('AVAILABLE_KEY') },
        { value: occupied, label: t('OCCUPIED_KEY') },
      ]}
    />
  );
};
