import {
  assignBed,
  createAdtEncounter,
  getOpenVisitsByPatient,
} from '@bahmni/services';
import type { QueryClient } from '@tanstack/react-query';
import { InpatientDataError, mapInpatientError } from '../domain/errors';
import { toAdmitResponse } from '../domain/mappers/adtEncounterMapper';
import { toActiveVisit } from '../domain/mappers/visitMapper';
import {
  buildTransferRequest,
  resolveTransferEncounterType,
  resolveTransferVisitTypeUuid,
} from '../domain/transferRequest';
import type {
  PendingMove,
  TransferInput,
  TransferOutcome,
} from '../domain/transferTypes';
import { pickAdtVisit } from '../domain/visit';
import type { EncounterConfig } from '../types/encounterConfig';
import { checkTargetBedFree, hasSecondPatient } from './adtBedGuards';
import { readLoginLocationUuid } from './loginLocation';
import { inpatientKeys } from './queryKeys';

export interface TransferChainDeps {
  queryClient: QueryClient;
  config: EncounterConfig;
  /** The login visit location, `undefined` when it could not be resolved (the last open visit then wins, FR-DATA-020). */
  visitLocationUuid: string | undefined;
  practitionerUuid: string;
}

/** Step 0: the fresh open visit the transfer lands in (FR-XFER-017); a failure here is an HTTP failure. */
const findOpenVisit = async (
  { queryClient, visitLocationUuid }: TransferChainDeps,
  patientUuid: string,
) => {
  const visits = await queryClient.fetchQuery({
    queryKey: inpatientKeys.visits(patientUuid),
    queryFn: async () =>
      (await getOpenVisitsByPatient(patientUuid)).map(toActiveVisit),
    staleTime: 0,
  });
  return pickAdtVisit(visits, visitLocationUuid);
};

/** Steps 4-5 plus the settle data: assign under the encounter and verify; a failed assign is the partial outcome and keeps the server's detail line (AD-12 b). */
const assignAndVerify = async (
  deps: TransferChainDeps,
  pending: PendingMove,
): Promise<TransferOutcome> => {
  try {
    await assignBed({
      bedId: pending.toBedId,
      patientUuid: pending.patientUuid,
      encounterUuid: pending.encounterUuid,
    });
  } catch (error) {
    const { serverMessage } = mapInpatientError(error);
    return {
      kind: 'partial',
      pending,
      ...(serverMessage !== undefined && { serverMessage }),
    };
  }
  return {
    kind: 'success',
    encounterUuid: pending.encounterUuid,
    bedConflict: await hasSecondPatient(
      deps.queryClient,
      pending.toBedId,
      pending.patientUuid,
    ),
  };
};

/**
 * The whole transfer (FR-XFER-004): visit check, fresh bed + layout, config, encounter, assign, verification. Thrown
 * errors are HTTP failures of steps 0-3; a taken bed and a partial assign are outcomes.
 */
export const runTransferChain = async (
  input: TransferInput,
  deps: TransferChainDeps,
): Promise<TransferOutcome> => {
  let visit;
  try {
    visit = await findOpenVisit(deps, input.patientUuid);
  } catch {
    return { kind: 'visit-check-failed' };
  }
  if (!visit) return { kind: 'no-active-visit' };

  const taken = await checkTargetBedFree(deps.queryClient, input.to);
  if (taken) {
    return { kind: 'bed-taken', occupantIdentifier: taken.occupantIdentifier };
  }

  const encounterType = resolveTransferEncounterType(deps.config);
  if (!encounterType.ok) {
    return { kind: 'config-error', code: encounterType.code };
  }
  const visitType = resolveTransferVisitTypeUuid(
    deps.config,
    visit.visitTypeName ?? '',
  );
  if (!visitType.ok) {
    return { kind: 'config-error', code: visitType.code };
  }

  const locationUuid = readLoginLocationUuid();
  if (!locationUuid) throw new InpatientDataError('locationMissing');
  const body = buildTransferRequest({
    patientUuid: input.patientUuid,
    encounterTypeUuid: encounterType.uuid,
    visitTypeUuid: visitType.uuid,
    noteConcept: input.noteConcept,
    noteText: input.noteText,
    locationUuid,
    practitionerUuid: deps.practitionerUuid,
  });
  const response = toAdmitResponse(await createAdtEncounter(body), body);
  return assignAndVerify(deps, {
    patientUuid: input.patientUuid,
    encounterUuid: response.encounterUuid,
    toBedId: input.to.bedId,
    toBedNumber: input.to.bedNumber,
    toWardUuid: input.to.wardUuid,
    fromBedId: input.from.bedId,
    fromBedNumber: input.from.bedNumber,
    fromWardUuid: input.from.wardUuid,
  });
};

/** Retry after a partial failure: steps 1, 4 and 5 with the saved encounter; never a visit check or a second encounter. */
export const runTransferRetryChain = async (
  pending: PendingMove,
  deps: TransferChainDeps,
): Promise<TransferOutcome> => {
  const taken = await checkTargetBedFree(deps.queryClient, {
    bedId: pending.toBedId,
    wardUuid: pending.toWardUuid,
  });
  return taken
    ? { kind: 'bed-taken', occupantIdentifier: taken.occupantIdentifier }
    : assignAndVerify(deps, pending);
};
