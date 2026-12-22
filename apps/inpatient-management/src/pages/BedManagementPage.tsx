import type { BedToolbarSlots } from '@bahmni/widgets';
import { useParams } from 'react-router';
import { AdtActions } from '../components/AdtActions';
import { BedDetailsPanel } from '../components/BedDetailsPanel';
import { BedLayout } from '../components/BedLayout';
import { EditBedTags } from '../components/EditBedTags';
import { WardView } from '../components/WardView';
import { useBedPanelPatient } from '../hooks/useBedPanelPatient';
import { usePatientDashboardOpener } from '../hooks/usePatientDashboardOpener';
import styles from './styles/BedManagementPage.module.scss';

/** Bed Management tab and its bed/patient routes: Ward View (spec 003), bed layout and details (spec 004). */
export const BedManagementPage = ({ printAction }: BedToolbarSlots) => {
  const { bedId, patientUuid } = useParams();
  // The patient the details panel describes (route patient, or the first occupant of the bed route, FR-BED-010).
  const { patientUuid: panelPatientUuid } = useBedPanelPatient();
  const onOpenPatientDashboard = usePatientDashboardOpener(
    panelPatientUuid ?? undefined,
  );

  return (
    <section
      id="inpatient-beds-page"
      data-testid="inpatient-beds-page-test-id"
      data-bed-id={bedId}
      data-patient-uuid={patientUuid}
      className={styles.page}
    >
      <div className={styles.panel}>
        <BedDetailsPanel
          slots={{
            adtActions: <AdtActions key={patientUuid ?? 'none'} />,
            editTagsAction: <EditBedTags />,
            onOpenPatientDashboard,
          }}
        />
      </div>
      <div className={styles.content}>
        <WardView />
        <BedLayout printAction={printAction} />
      </div>
    </section>
  );
};
