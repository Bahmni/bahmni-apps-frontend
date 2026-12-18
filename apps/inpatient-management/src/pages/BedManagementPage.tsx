import { useParams } from 'react-router';

/** Placeholder of the Bed Management tab and its bed/patient routes; replaced by spec 004. */
export const BedManagementPage = () => {
  const { bedId, patientUuid } = useParams();

  return (
    <section
      id="inpatient-beds-page"
      data-testid="inpatient-beds-page-test-id"
      data-bed-id={bedId}
      data-patient-uuid={patientUuid}
    />
  );
};
