import {
  dispatchConsultationStart,
  getPatientObservationsBundle,
} from '@bahmni/services';
import type { QueryClient } from '@tanstack/react-query';
import type { Observation } from 'fhir/r4';
import { extractFormName } from '../../observations/utils';
import { extractId } from '../../utils/Observations';
import { TaskActionType } from '../constants';
import type { TaskAction, TaskViewModel } from '../models';
import { extractFormNameFromTask } from '../utils';

const handleLaunchFormAction = (
  action: TaskAction,
  task: TaskViewModel,
): void => {
  const formName = extractFormNameFromTask(
    task,
    action.handlerConfig.formInputCode as string,
  );

  dispatchConsultationStart({
    context: {
      encounterType: action.handlerConfig.encounterType as string | undefined,
      formName,
      directFormMode: true,
      basedOn: task.fhirResource,
    },
    action: { type: 'create', resourceType: 'Observation' },
  });
};

const observationTime = (obs: Observation): number =>
  Date.parse(obs.effectiveDateTime ?? obs.meta?.lastUpdated ?? '') || 0;

const resolveLatestEncounterWithForm = async (
  formName: string,
  patientId: string | undefined,
  queryClient: QueryClient,
  encounterUuids?: string[],
): Promise<string | undefined> => {
  if (!patientId || !encounterUuids || encounterUuids.length === 0)
    return undefined;

  const bundle = await queryClient.fetchQuery({
    queryKey: ['observationsByEncounters', patientId, encounterUuids],
    queryFn: () =>
      getPatientObservationsBundle(
        patientId,
        undefined,
        undefined,
        encounterUuids,
      ),
    staleTime: 0,
  });

  const target = formName.toLowerCase();
  const latest = (bundle.entry ?? [])
    .map((entry) => entry.resource)
    .filter((r): r is Observation => r?.resourceType === 'Observation')
    .filter((obs) => extractFormName(obs)?.toLowerCase() === target)
    .sort((a, b) => observationTime(b) - observationTime(a))[0];
  return extractId(latest?.encounter?.reference);
};

const resolveSourceEncounterUuid = async (
  task: TaskViewModel,
  formName: string | null,
  queryClient: QueryClient,
  encounterUuids?: string[],
): Promise<string | undefined> => {
  if (!formName) return undefined;
  const serviceRequestId = extractId(task.fhirResource.basedOn?.[0]?.reference);
  const patientId = extractId(task.fhirResource.for?.reference);
  if (!serviceRequestId) {
    return resolveLatestEncounterWithForm(
      formName,
      patientId,
      queryClient,
      encounterUuids,
    );
  }
  if (!patientId) return undefined;

  const bundle = await queryClient.fetchQuery({
    queryKey: ['observationsByServiceRequest', serviceRequestId],
    queryFn: () =>
      getPatientObservationsBundle(patientId, undefined, serviceRequestId),
  });

  const target = formName.toLowerCase();
  const firstMatch = (bundle.entry ?? [])
    .map((entry) => entry.resource)
    .filter((r): r is Observation => r?.resourceType === 'Observation')
    .find((obs) => extractFormName(obs)?.toLowerCase() === target);
  return extractId(firstMatch?.encounter?.reference);
};

const handleEditFormAction = async (
  action: TaskAction,
  task: TaskViewModel,
  queryClient: QueryClient,
  encounterUuids?: string[],
): Promise<void> => {
  const formName = extractFormNameFromTask(
    task,
    action.handlerConfig.formInputCode as string,
  );
  const sourceEncounterUuid = await resolveSourceEncounterUuid(
    task,
    formName,
    queryClient,
    encounterUuids,
  );

  dispatchConsultationStart({
    context: {
      encounterType: action.handlerConfig.encounterType as string | undefined,
      encounter: sourceEncounterUuid
        ? { resourceType: 'Encounter', id: sourceEncounterUuid }
        : undefined,
      formName,
      directFormMode: true,
      basedOn: task.fhirResource,
    },
    action: { type: 'update', resourceType: 'Observation' },
  });
};

export const handleTaskAction = (
  action: TaskAction,
  task: TaskViewModel,
  queryClient: QueryClient,
  encounterUuids?: string[],
): void | Promise<void> => {
  if (action.type === TaskActionType.LAUNCH_FORM) {
    return handleLaunchFormAction(action, task);
  }
  if (action.type === TaskActionType.EDIT_FORM) {
    return handleEditFormAction(action, task, queryClient, encounterUuids);
  }
};
