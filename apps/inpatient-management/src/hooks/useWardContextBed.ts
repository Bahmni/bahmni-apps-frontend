import { useParams } from 'react-router';
import type { BedDetails } from '../services/bed';
import { useBedDetails } from './useBedDetails';
import { usePatientBed } from './usePatientBed';

interface WardContextBed {
  /** The bed of the bed route or the patient's bed on the patient route; `null` otherwise or when it cannot be read. */
  contextBed: BedDetails | null;
  /** True only while the bed of the active route is still loading. */
  isContextPending: boolean;
}

/**
 * Bed whose ward and room pre-select the Ward View (FR-WARD-027): `/beds/bed/:bedId` reads the bed,
 * `/beds/patient/:patientUuid` the patient's bed. An unreadable bed or id gives no context.
 */
export const useWardContextBed = (): WardContextBed => {
  const { bedId, patientUuid } = useParams();
  const bedQuery = useBedDetails(bedId);
  const patientBedQuery = usePatientBed(patientUuid);

  if (bedId !== undefined) {
    return {
      contextBed: bedQuery.data ?? null,
      isContextPending: bedQuery.isPending,
    };
  }
  if (patientUuid !== undefined) {
    return {
      contextBed: patientBedQuery.data ?? null,
      isContextPending: patientBedQuery.isPending,
    };
  }
  return { contextBed: null, isContextPending: false };
};
