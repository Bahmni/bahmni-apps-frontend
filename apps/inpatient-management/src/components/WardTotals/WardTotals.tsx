import { Tile } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { getWardTotals } from '../../domain/wardRoomSelection';
import type { AdmissionLocationDetail } from '../../services/ward';
import styles from './styles/WardTotals.module.scss';

interface WardTotalsProps {
  detail: Pick<AdmissionLocationDetail, 'totalBeds' | 'occupiedBeds'>;
}

/** Non-interactive totals of the selected ward: numbers and words are separate texts (FR-WARD-028). */
export const WardTotals = ({ detail }: WardTotalsProps) => {
  const { t } = useTranslation();
  const { total, available, occupied } = getWardTotals(detail);

  return (
    <Tile
      role="group"
      aria-label={t('INPATIENT_WARD_TOTALS_ARIA')}
      className={styles.totals}
      testId="ward-totals-test-id"
    >
      <p className={styles.total}>
        <span>{t('TOTAL_BEDS_KEY')}</span>{' '}
        <span className={styles.count}>{total}</span>
      </p>
      <p className={styles.line}>
        <span className={styles.count}>{available}</span>{' '}
        <span>{t('AVAILABLE_KEY')}</span>
      </p>
      <p className={styles.line}>
        <span className={styles.count}>{occupied}</span>{' '}
        <span>{t('OCCUPIED_KEY')}</span>
      </p>
    </Tile>
  );
};
