import { getAdmissionLocationDetail, getBedById } from '@bahmni/services';
import type { QueryClient } from '@tanstack/react-query';
import { inpatientKeys } from '../constants/queryKeys';
import { findBedLayoutStatus } from '../domain/layoutStatus';
import { toBedDetails } from '../domain/mappers/bedMapper';
import { toAdmissionLocationLayout } from '../domain/mappers/wardMapper';
import { isBedOccupiedForAssignment } from '../domain/occupant';
import type { BedDetails } from '../types/bed';

/** The fresh read of a bed through the cache, under the registry key with `staleTime: 0`. */
export const readBedFresh = (queryClient: QueryClient, bedId: number) =>
  queryClient.fetchQuery({
    queryKey: inpatientKeys.bed(bedId),
    queryFn: async (): Promise<BedDetails> =>
      toBedDetails(await getBedById(bedId)),
    staleTime: 0,
  });

/**
 * The AD-11 pre-write guard shared by Admit and Transfer: the target bed and its ward layout read fresh, together; a
 * taken bed (a patient, or a layout status other than AVAILABLE) ends the chain before any write (FR-ADMIT-012, FR-XFER-004).
 */
export const checkTargetBedFree = async (
  queryClient: QueryClient,
  { bedId, wardUuid }: { bedId: number; wardUuid: string },
): Promise<{ occupantIdentifier: string | null } | null> => {
  const [bed, layout] = await Promise.all([
    readBedFresh(queryClient, bedId),
    queryClient.fetchQuery({
      queryKey: inpatientKeys.ward(wardUuid),
      queryFn: async () =>
        toAdmissionLocationLayout(
          await getAdmissionLocationDetail(wardUuid),
          wardUuid,
        ),
      staleTime: 0,
    }),
  ]);
  const { blocked, occupantIdentifier } = isBedOccupiedForAssignment(
    bed,
    findBedLayoutStatus(layout, bedId),
  );
  return blocked ? { occupantIdentifier } : null;
};

/** The post-commit verification read: another patient on the bed is a conflict; an unreadable bed is not (DEF-ADMIT-10). */
export const hasSecondPatient = async (
  queryClient: QueryClient,
  bedId: number,
  patientUuid: string,
): Promise<boolean> => {
  try {
    const bed = await readBedFresh(queryClient, bedId);
    return bed.patients.some((patient) => patient.uuid !== patientUuid);
  } catch {
    return false;
  }
};
