import {
  assignBed,
  createAdtEncounter,
  endVisitAndCreateAdtEncounter,
  getAdmissionLocationDetail,
  getBedById,
} from '@bahmni/services';
import type { QueryClient } from '@tanstack/react-query';
import {
  buildAdmitRequest,
  resolveAdmitEncounterType,
  resolveAdmitVisitTypeUuid,
} from '../domain/admitRequest';
import type {
  AdmitInput,
  AdmitOutcome,
  PendingAssignment,
} from '../domain/admitTypes';
import { InpatientDataError } from '../domain/errors';
import { findBedLayoutStatus } from '../domain/layoutStatus';
import { toAdmitResponse } from '../domain/mappers/adtEncounterMapper';
import { toBedDetails } from '../domain/mappers/bedMapper';
import { toAdmissionLocationLayout } from '../domain/mappers/wardMapper';
import { isBedOccupiedForAssignment } from '../domain/occupant';
import type { EncounterConfig } from '../types/encounterConfig';
import { readLoginLocationUuid } from './loginLocation';
import { inpatientKeys } from './queryKeys';

export type {
  AdmitChainInput,
  AdmitInput,
  AdmitOutcome,
  PendingAssignment,
} from '../domain/admitTypes';

export interface AdmitChainDeps {
  queryClient: QueryClient;
  config: EncounterConfig;
  defaultVisitName: string | null;
  practitionerUuid: string;
}

interface BedTarget {
  bedId: number;
  bedNumber: string;
  wardUuid: string;
}

/** The bed as the app reads it (the cache key `inpatientKeys.bed` holds this view model). */
const readBed = async (bedId: number) => toBedDetails(await getBedById(bedId));

/** Step 1: the bed and its ward layout read fresh, together; a taken bed ends the chain before any write (FR-ADMIT-012, 014, 032). */
const checkBedFree = async (
  { queryClient }: AdmitChainDeps,
  { bedId, wardUuid }: BedTarget,
): Promise<Extract<AdmitOutcome, { kind: 'bed-taken' }> | null> => {
  const [bed, layout] = await Promise.all([
    queryClient.fetchQuery({
      queryKey: inpatientKeys.bed(bedId),
      queryFn: () => readBed(bedId),
      staleTime: 0,
    }),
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
  return blocked ? { kind: 'bed-taken', occupantIdentifier } : null;
};

/** Step 5: a post-commit read that can see a second patient the assign response cannot (DEF-ADMIT-10); an unreadable bed is not a conflict. */
const hasSecondPatient = async (
  { queryClient }: AdmitChainDeps,
  bedId: number,
  patientUuid: string,
): Promise<boolean> => {
  try {
    const bed = await queryClient.fetchQuery({
      queryKey: inpatientKeys.bed(bedId),
      queryFn: () => readBed(bedId),
      staleTime: 0,
    });
    return bed.patients.some((patient) => patient.uuid !== patientUuid);
  } catch {
    return false;
  }
};

/** Steps 4 and 5: assign the bed under the encounter; a failed assignment keeps the encounter as a pending assignment (FR-ADMIT-016). */
const assignAndVerify = async (
  deps: AdmitChainDeps,
  pending: PendingAssignment,
): Promise<AdmitOutcome> => {
  try {
    await assignBed({
      bedId: pending.bedId,
      patientUuid: pending.patientUuid,
      encounterUuid: pending.encounterUuid,
    });
  } catch {
    return { kind: 'partial', pending };
  }
  return {
    kind: 'success',
    encounterUuid: pending.encounterUuid,
    bedConflict: await hasSecondPatient(
      deps,
      pending.bedId,
      pending.patientUuid,
    ),
  };
};

/** The whole admit: fresh bed check, config checks, encounter, assignment, verification (FR-ADMIT-012). Thrown errors are HTTP failures of steps 1 to 3. */
export const runAdmitChain = async (
  input: AdmitInput,
  deps: AdmitChainDeps,
): Promise<AdmitOutcome> => {
  const { selectedBed, patientUuid, branch, visitSummary } = input;
  const taken = await checkBedFree(deps, selectedBed);
  if (taken) return taken;

  const encounterType = resolveAdmitEncounterType(deps.config);
  if (!encounterType.ok)
    return { kind: 'config-error', code: encounterType.code };
  const visitType = resolveAdmitVisitTypeUuid({
    branch,
    visitSummary,
    config: deps.config,
    defaultVisitName: deps.defaultVisitName,
  });
  if (!visitType.ok) return { kind: 'config-error', code: visitType.code };

  const locationUuid = readLoginLocationUuid();
  if (!locationUuid) throw new InpatientDataError('locationMissing');
  const body = buildAdmitRequest({
    patientUuid,
    encounterTypeUuid: encounterType.uuid,
    visitTypeUuid: visitType.uuid,
    noteConcept: input.noteConcept,
    noteText: input.noteText,
    locationUuid,
    practitionerUuid: deps.practitionerUuid,
  });
  const response = toAdmitResponse(
    branch === 'convert' && visitSummary !== null
      ? await endVisitAndCreateAdtEncounter(visitSummary.uuid, body)
      : await createAdtEncounter(body),
    body,
  );

  return assignAndVerify(deps, {
    patientUuid: response.patientUuid,
    encounterUuid: response.encounterUuid,
    bedId: selectedBed.bedId,
    bedNumber: selectedBed.bedNumber,
    wardUuid: selectedBed.wardUuid,
  });
};

/** Retry after a partial failure: steps 1, 4 and 5 with the saved encounter; never a second encounter (FR-ADMIT-016). */
export const runRetryChain = async (
  pending: PendingAssignment,
  deps: AdmitChainDeps,
): Promise<AdmitOutcome> => {
  const taken = await checkBedFree(deps, pending);
  return taken ?? assignAndVerify(deps, pending);
};
