import {
  assignBed,
  createAdtEncounter,
  endVisitAndCreateAdtEncounter,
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
import { toAdmitResponse } from '../domain/mappers/adtEncounterMapper';
import type { EncounterConfig } from '../types/encounterConfig';
import { checkTargetBedFree, hasSecondPatient } from './adtBedGuards';
import { readLoginLocationUuid } from './loginLocation';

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

/** Step 1 (shared guard): a taken target bed ends the chain before any write (FR-ADMIT-012, 014, 032). */
const checkBedFree = async (
  { queryClient }: AdmitChainDeps,
  { bedId, wardUuid }: BedTarget,
): Promise<Extract<AdmitOutcome, { kind: 'bed-taken' }> | null> => {
  const taken = await checkTargetBedFree(queryClient, { bedId, wardUuid });
  return taken
    ? { kind: 'bed-taken', occupantIdentifier: taken.occupantIdentifier }
    : null;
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
      deps.queryClient,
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
