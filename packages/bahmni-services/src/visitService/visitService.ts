import { get, post } from '../api';
import { dispatchAuditEvent } from '../auditLogService/auditEventDispatcher';
import { AUDIT_LOG_EVENT_DETAILS } from '../auditLogService/constants';
import type { AuditEventType } from '../auditLogService/models';
import { getUserLoginLocation } from '../userService/userService';
import {
  CREATE_VISIT_URL,
  GET_ACTIVE_VISIT_URL,
  GET_VISIT_LOCATION,
  OPEN_VISIT_REPRESENTATION,
  VISIT_SUMMARY_URL,
  VISIT_TYPES_URL,
  VISIT_URL,
} from './constants';
import type {
  ActiveVisit,
  CreatedVisit,
  OpenVisitListResponse,
  OpenVisitResponse,
  VisitData,
  VisitLocationResponse,
  VisitSummaryResponse,
  VisitType,
  VisitTypes,
} from './models';

/**
 * Fetches visit types from Bahmni configuration
 * @returns Promise<VisitTypes> - Visit types response with name-uuid mapping
 */
export const getVisitTypes = async (): Promise<VisitTypes> => {
  return get<VisitTypes>(VISIT_TYPES_URL());
};

/**
 * Get active visits for a patient
 * @param patientUuid - The UUID of the patient
 * @returns Promise<{results: Array<{uuid: string}>}> - The active visit data
 */
export const getActiveVisitByPatient = async (
  patientUuid: string,
): Promise<ActiveVisit> => {
  return get<ActiveVisit>(GET_ACTIVE_VISIT_URL(patientUuid));
};

/**
 * GET visit?patient=: the open visits of a patient with their location
 * @param patientUuid - The UUID of the patient
 * @returns Promise<OpenVisitResponse[]> - The open visits; an absent result list is empty
 */
export const getOpenVisitsByPatient = async (
  patientUuid: string,
): Promise<OpenVisitResponse[]> => {
  const { results } = await get<OpenVisitListResponse>(VISIT_URL, {
    params: {
      patient: patientUuid,
      includeInactive: false,
      v: OPEN_VISIT_REPRESENTATION,
    },
  });
  return results ?? [];
};

/**
 * GET bahmnicore/visit/summary?visitUuid=: the admission and discharge state of a visit
 * @param visitUuid - The UUID of the visit
 * @returns Promise<VisitSummaryResponse | null> - The summary, `null` for an empty body
 */
export const getVisitSummary = async (
  visitUuid: string,
): Promise<VisitSummaryResponse | null> => {
  const summary = await get<VisitSummaryResponse | '' | null>(
    VISIT_SUMMARY_URL,
    { params: { visitUuid } },
  );
  return summary === '' ? null : summary;
};

/**
 * Get visit location UUID for a given login location
 * @param loginLocation - The login location UUID
 * @returns Promise<VisitLocationResponse> - The visit location details including UUID
 */
export const getVisitLocationUUID = async (
  loginLocation: string,
): Promise<VisitLocationResponse> => {
  return get<VisitLocationResponse>(GET_VISIT_LOCATION(loginLocation));
};

/**
 * Create a new visit for a patient
 * @param visitData - The visit data including patient UUID, visit type, and location
 * @returns Promise<CreatedVisit> - The created visit object
 */
const createVisit = async (visitData: VisitData): Promise<CreatedVisit> => {
  return post<CreatedVisit>(CREATE_VISIT_URL, visitData);
};

/**
 * Checks if a patient has an active visit
 * @param patientUuid - The UUID of the patient
 * @returns Promise<boolean> - True if patient has an active visit, false otherwise
 */
export const checkIfActiveVisitExists = async (
  patientUuid: string,
): Promise<boolean> => {
  const response = await getActiveVisitByPatient(patientUuid);
  return response?.results && response.results.length > 0;
};

/**
 * Creates a new visit for a patient with the specified visit type
 * Automatically sets the visit location based on the user's login location
 * Fetches the correct visit location UUID from Bahmni's visitLocation endpoint
 * Dispatches an audit event after successful visit creation
 * @param patientUuid - The UUID of the patient
 * @param visitType - The visit type object containing name and uuid
 * @returns Promise<CreatedVisit> - The created visit object
 */
export const createVisitForPatient = async (
  patientUuid: string,
  visitType: VisitType,
): Promise<CreatedVisit> => {
  const visitLocationUUID = await getVisitLocationUUID(
    getUserLoginLocation().uuid,
  );

  const visitDetails = {
    patient: patientUuid,
    visitType: visitType.uuid,
    location: visitLocationUUID.uuid,
  };

  const result = await createVisit(visitDetails);

  dispatchAuditEvent({
    eventType: AUDIT_LOG_EVENT_DETAILS.OPEN_VISIT.eventType as AuditEventType,
    patientUuid,
    messageParams: { visitType: visitType.name },
    module: AUDIT_LOG_EVENT_DETAILS.OPEN_VISIT.module,
  });

  return result;
};
