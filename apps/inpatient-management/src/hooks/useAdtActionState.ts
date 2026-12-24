import { hasPrivilege } from '@bahmni/services';
import { useUserPrivilege } from '@bahmni/widgets';
import {
  ASSIGN_BEDS_PRIVILEGE,
  EDIT_ADMISSION_LOCATIONS_PRIVILEGE,
  EDIT_ENCOUNTERS_PRIVILEGE,
} from '../constants/app';
import { getAdmitControlState } from '../domain/admitControls';
import { getAdtActionAvailability } from '../domain/adtAvailability';
import { useActiveVisit } from './useActiveVisit';
import { useAdtPending } from './useAdtPending';
import { usePatientBed } from './usePatientBed';
import { usePatientDemographics } from './usePatientDemographics';
import { useSelectedTargetBed } from './useSelectedTargetBed';

/**
 * Everything the ADT action row needs (it is only mounted on the patient route, for the route patient) to decide what to show (FR-ADMIT-001/002/004/006/024): the route patient, the
 * loaded state of the patient, its bed and its visit, the three write privileges, and the derived Admit controls.
 * Nothing is copied into state (R-20).
 */
export const useAdtActionState = (
  patientUuid: string,
  hasPendingAssignment: boolean,
) => {
  const { selectedBed } = useSelectedTargetBed();
  const { userPrivileges } = useUserPrivilege();
  const adtPending = useAdtPending();
  const demographics = usePatientDemographics(patientUuid);
  const patientBed = usePatientBed(patientUuid);
  const visit = useActiveVisit(patientUuid);

  const patientLoaded = demographics.isSuccess && patientBed.isSuccess;
  let visitCheck: 'error' | 'settled' | 'pending' = 'pending';
  if (visit.isError) {
    visitCheck = 'error';
  } else if (visit.isSuccess) {
    visitCheck = 'settled';
  }
  // Three separate calls: a list argument of `hasPrivilege` is an ANY match.
  const hasServerPrivileges =
    hasPrivilege(userPrivileges, ASSIGN_BEDS_PRIVILEGE) &&
    hasPrivilege(userPrivileges, EDIT_ADMISSION_LOCATIONS_PRIVILEGE) &&
    hasPrivilege(userPrivileges, EDIT_ENCOUNTERS_PRIVILEGE);

  const availability = getAdtActionAvailability({
    mode: 'patient',
    hasPatient: patientLoaded,
    currentBedId: patientBed.data?.bedId ?? null,
    selectedBedId: selectedBed?.bedId ?? null,
    isEditMode: false,
    hasAssignBedsPrivilege: hasPrivilege(userPrivileges, ASSIGN_BEDS_PRIVILEGE),
    hasServerPrivileges,
    isVisitSettled: visitCheck === 'settled',
    isMutationPending: adtPending,
  });

  return {
    controls: getAdmitControlState({
      availability,
      hasPendingAssignment,
      visitCheck,
    }),
    availability,
    patient: demographics.data ?? null,
    patientBed: patientBed.data ?? null,
    visitSummary: visit.data ?? null,
    patientHasBed: patientBed.data != null,
    retryVisitCheck: () => void visit.refetch(),
  };
};
