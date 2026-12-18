import { useParams } from 'react-router';
import { WardView } from '../components/WardView';

/** Bed Management tab and its bed/patient routes: the Ward View of spec 003; the bed grid and panels are spec 004. */
export const BedManagementPage = () => {
  const { bedId, patientUuid } = useParams();

  return (
    <section
      id="inpatient-beds-page"
      data-testid="inpatient-beds-page-test-id"
      data-bed-id={bedId}
      data-patient-uuid={patientUuid}
    >
      <WardView />
    </section>
  );
};
