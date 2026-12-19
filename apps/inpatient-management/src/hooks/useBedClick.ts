import { useTranslation } from '@bahmni/services';
import { matchPath } from 'react-router';
import { INPATIENT_ROUTES } from '../constants/routes';
import type { BedLayoutItem } from '../services/ward';
import { useBedAnnouncement } from './useBedAnnouncement';
import { useBedLayoutContext } from './useBedLayoutContext';
import { useBedSelection } from './useBedSelection';

/** Patient uuid of a router path that is the patient route, else `null`. */
const patientOfPath = (navigateTo: string): string | null =>
  matchPath(INPATIENT_ROUTES.bedByPatient, navigateTo.split('?')[0])?.params
    .patientUuid ?? null;

/**
 * What a click on a bed does (FR-BED-007/008) and the announcement of a patient switch it may cause (FR-BED-037):
 * the live region speaks only after a click that moves to another patient.
 */
export const useBedClick = () => {
  const { t } = useTranslation();
  const { patientUuid } = useBedLayoutContext();
  const { selectedBedId, select } = useBedSelection();
  const { announcement, announceNext } = useBedAnnouncement();

  const onSelectBed = (bed: BedLayoutItem) => {
    const outcome = select(bed.bedId);
    const target =
      outcome?.navigateTo != null ? patientOfPath(outcome.navigateTo) : null;
    if (target !== null && target !== patientUuid) {
      announceNext(
        t('INPATIENT_BED_PATIENT_SWITCHED', {
          name: bed.patient?.name ?? bed.patient?.identifier ?? '',
        }),
      );
    }
  };

  return { selectedBedId, announcement, onSelectBed };
};
