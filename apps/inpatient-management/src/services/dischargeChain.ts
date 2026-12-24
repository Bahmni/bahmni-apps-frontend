import { createDischargeEncounter, getBedsByPatient } from '@bahmni/services';
import type { QueryClient } from '@tanstack/react-query';
import { inpatientKeys } from '../constants/queryKeys';
import {
  buildDischargeRequest,
  resolveDischargeEncounterType,
} from '../domain/dischargeRequest';
import { InpatientDataError } from '../domain/errors';
import { toDischargeResponse } from '../domain/mappers/adtEncounterMapper';
import { toFirstBedDetails } from '../domain/mappers/bedMapper';
import type {
  CurrentBed,
  DischargeInput,
  DischargeOutcome,
} from '../domain/transferTypes';
import type { EncounterConfig } from '../types/encounterConfig';
import { readLoginLocationUuid } from './loginLocation';

export interface DischargeChainDeps {
  queryClient: QueryClient;
  config: EncounterConfig;
  practitionerUuid: string;
}

/**
 * Step 1: the patient's bed read fresh before the discharge; no bed means another user already released it
 * (FR-DISCH-005, DEF-DISCH-08). An unreadable bed is an HTTP failure of the chain.
 */
const readCurrentBed = async (
  { queryClient }: DischargeChainDeps,
  patientUuid: string,
): Promise<CurrentBed | null> => {
  const bed = await queryClient.fetchQuery({
    queryKey: inpatientKeys.patientBed(patientUuid),
    queryFn: async () => toFirstBedDetails(await getBedsByPatient(patientUuid)),
    staleTime: 0,
  });
  return bed
    ? {
        bedId: bed.bedId,
        bedNumber: bed.bedNumber,
        wardUuid: bed.wardUuid,
        wardName: bed.wardName ?? '',
        roomName: bed.roomName ?? '',
      }
    : null;
};

/**
 * The discharge (FR-DISCH-005): fresh bed read, config check, POST, settle data. Thrown errors are HTTP failures of
 * steps 1 and 3; already released and a missing encounter type are outcomes.
 */
export const runDischargeChain = async (
  input: DischargeInput,
  deps: DischargeChainDeps,
): Promise<DischargeOutcome> => {
  const currentBed = await readCurrentBed(deps, input.patientUuid);
  if (!currentBed) return { kind: 'already-released' };

  const encounterType = resolveDischargeEncounterType(deps.config);
  if (!encounterType.ok) {
    return { kind: 'config-error', code: encounterType.code };
  }

  const locationUuid = readLoginLocationUuid();
  if (!locationUuid) throw new InpatientDataError('locationMissing');
  const body = buildDischargeRequest({
    patientUuid: input.patientUuid,
    encounterTypeUuid: encounterType.uuid,
    noteConcept: input.noteConcept,
    noteText: input.noteText,
    locationUuid,
    practitionerUuid: deps.practitionerUuid,
  });
  const response = toDischargeResponse(
    await createDischargeEncounter(body),
    body,
  );
  return {
    kind: 'success',
    encounterUuid: response.encounterUuid,
    visitUuid: response.visitUuid,
    bedNumber: currentBed.bedNumber,
  };
};
