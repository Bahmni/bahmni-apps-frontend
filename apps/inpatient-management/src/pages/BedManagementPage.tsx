import { useParams } from 'react-router';
import { BedDetailsPanel } from '../components/BedDetailsPanel';
import { BedLayout } from '../components/BedLayout';
import type { BedToolbarSlots } from '../components/BedToolbar';
import { WardView } from '../components/WardView';
import styles from './styles/BedManagementPage.module.scss';

/** Bed Management tab and its bed/patient routes: Ward View (spec 003), bed layout and details (spec 004). */
export const BedManagementPage = ({ printAction }: BedToolbarSlots) => {
  const { bedId, patientUuid } = useParams();

  return (
    <section
      id="inpatient-beds-page"
      data-testid="inpatient-beds-page-test-id"
      data-bed-id={bedId}
      data-patient-uuid={patientUuid}
      className={styles.page}
    >
      <div className={styles.panel}>
        <BedDetailsPanel />
      </div>
      <div className={styles.content}>
        <WardView />
        <BedLayout printAction={printAction} />
      </div>
    </section>
  );
};
