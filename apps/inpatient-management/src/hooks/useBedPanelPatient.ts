import { useParams } from 'react-router';
import type { WardManagementMode } from '../domain/adtAvailability';
import { parseBedId } from '../domain/bedId';
import { useBedDetails } from './useBedDetails';
import { useBedLayoutContext } from './useBedLayoutContext';
import { usePatientDemographics } from './usePatientDemographics';

interface BedPanelPatient {
  mode: WardManagementMode;
  /** Patient shown in Patient Details: the route patient, or the first occupant of the route bed (FR-BED-010). */
  patientUuid: string | null;
  demographics: ReturnType<typeof usePatientDemographics>;
  /** The bed route carries an id the server cannot parse: no request is made (FR-BED-026). */
  hasInvalidBedId: boolean;
  /** Failure of the bed request of the bed route (unknown numeric id); `null` otherwise. */
  bedQueryError: unknown;
  /** The bed of the bed route is still being read: the panel cannot tell yet whether it has an occupant. */
  isBedPending: boolean;
  retryBed: () => void;
}

/** Who the details panel describes and the state of the requests behind it. */
export const useBedPanelPatient = (): BedPanelPatient => {
  const { bedId } = useParams();
  const { mode, patientUuid: routePatient, contextBed } = useBedLayoutContext();
  const hasInvalidBedId = mode === 'bed' && parseBedId(bedId) === null;
  const bedQuery = useBedDetails(bedId);

  let patientUuid: string | null = null;
  if (mode === 'patient') {
    patientUuid = routePatient;
  } else if (mode === 'bed') {
    patientUuid = contextBed?.patients[0]?.uuid ?? null;
  }
  const demographics = usePatientDemographics(patientUuid ?? undefined);

  return {
    mode,
    patientUuid,
    demographics,
    hasInvalidBedId,
    bedQueryError: !hasInvalidBedId && bedQuery.isError ? bedQuery.error : null,
    isBedPending: mode === 'bed' && !hasInvalidBedId && bedQuery.isPending,
    retryBed: () => void bedQuery.refetch(),
  };
};
