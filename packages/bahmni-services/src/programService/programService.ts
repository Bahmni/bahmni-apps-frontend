import { get, post } from '../api';
import { getDisplayNameForConcept } from '../conceptService';
import { isDate } from '../date/date';
import {
  PATIENT_PROGRAMS_URL,
  PATIENT_PROGRAMS_PAGE_URL,
  PROGRAM_DETAILS_URL,
  PROGRAMS_URL,
  ALL_PROGRAMS_URL,
} from './constants';
import {
  PatientProgramsResponse,
  Program,
  ProgramEnrollment,
  ProgramsResponse,
} from './model';

/**
 * Fetches programs for a given patient UUID
 * @param patientUUID - The UUID of the patient
 * @returns Promise resolving to a list containing programs
 */
export const getPatientPrograms = async (
  patientUUID: string,
): Promise<PatientProgramsResponse> => {
  return await get<PatientProgramsResponse>(PATIENT_PROGRAMS_URL(patientUUID));
};

export interface ProgramPage {
  programs: ProgramEnrollment[];
  total: number | undefined;
}

/**
 * Fetches a single page of patient programs using offset-based pagination.
 * Uses startIndex = (page - 1) * count to jump directly to any page.
 * @param patientUUID - The UUID of the patient
 * @param count - Number of items per page (default 15)
 * @param page - 1-based page number (default 1)
 * @returns Promise resolving to a ProgramPage with programs and total count
 */
export const getPatientProgramsPage = async (
  patientUUID: string,
  count: number = 15,
  page: number = 1,
): Promise<ProgramPage> => {
  const startIndex = (page - 1) * count;
  const response = await get<PatientProgramsResponse>(
    PATIENT_PROGRAMS_PAGE_URL(patientUUID, count, startIndex),
  );
  return {
    programs: response.results,
    total: response.totalCount,
  };
};

/**
 * Fetches program for a given program UUID
 * @param programUUID - The UUID of the program
 * @returns Promise resolving to a program
 */
export const getProgramByUUID = async (
  programUUID: string,
): Promise<ProgramEnrollment> => {
  return await get<ProgramEnrollment>(PROGRAM_DETAILS_URL(programUUID));
};

/**
 * Updates the state of a program enrollment
 * @param programEnrollmentUUID - The UUID of the program enrollment to update
 * @param stateUUID - The UUID of the program workflow state to move the enrollment to
 * @param outcomeUUID - Optional UUID of the outcome concept to set, e.g. the reason an enrollment is cancelled
 * @param startDate - Optional start date of the new state. Without one the server uses the current time
 * @param stateTransitionReasonUUID - Optional reason for the state change. It is sent inside the posted state, and the server stores it against the transition. It is not the program outcome
 * @returns Promise resolving to the updated program enrollment
 */
export const updateProgramState = async (
  programEnrollmentUUID: string,
  stateUUID: string,
  outcomeUUID?: string,
  startDate?: string,
  stateTransitionReasonUUID?: string,
): Promise<ProgramEnrollment> => {
  const body = {
    uuid: programEnrollmentUUID,
    states: [
      {
        state: { uuid: stateUUID },
        ...(startDate && { startDate }),
        ...(stateTransitionReasonUUID && {
          reason: stateTransitionReasonUUID,
        }),
      },
    ],
    ...(outcomeUUID && { outcome: outcomeUUID }),
  };
  return await post<ProgramEnrollment>(
    PROGRAMS_URL(programEnrollmentUUID),
    body,
  );
};

/**
 * Gets the current state name of a program enrollment
 * @param enrollment - The program enrollment object
 * @returns The name of the current state or null if not available
 */
export function getCurrentStateName(
  enrollment: ProgramEnrollment,
): string | null {
  if (enrollment.states.length === 0) {
    return null;
  }

  let currentState;

  if (enrollment.dateCompleted !== null) {
    const statesWithEndDate = enrollment.states.filter(
      (state) => state.endDate !== null,
    );
    const sortedStates = statesWithEndDate.sort((a, b) => {
      const dateA = new Date(a.auditInfo.dateCreated).getTime();
      const dateB = new Date(b.auditInfo.dateCreated).getTime();
      return dateA - dateB;
    });
    currentState = sortedStates[sortedStates.length - 1];
  } else {
    currentState = enrollment.states.find((state) => state.endDate === null);
  }

  if (!currentState) {
    return null;
  }

  return (
    getDisplayNameForConcept(currentState.state.concept.names) ??
    currentState.state.concept.display
  );
}

/**
 * Extracts attributes from a program enrollment based on provided attribute names
 * @param enrollment - The program enrollment object
 * @param programAttributes - List of attribute names to extract
 * @returns A map of attribute names to their values or null if not available
 */
export function extractAttributes(
  enrollment: ProgramEnrollment,
  programAttributes: string[],
): Record<string, string | Date | null> {
  if (programAttributes.length === 0) {
    return {};
  }

  const attributesMap: Record<string, string | Date | null> = {};

  for (const attributeName of programAttributes) {
    const foundAttribute = enrollment.attributes.find(
      (attr) => attr.attributeType.display === attributeName,
    );
    if (foundAttribute) {
      if (typeof foundAttribute.value === 'string') {
        if (isDate(foundAttribute.value)) {
          attributesMap[attributeName] = new Date(foundAttribute.value);
        } else {
          attributesMap[attributeName] = foundAttribute.value;
        }
      } else {
        attributesMap[attributeName] = foundAttribute.value.name!.name;
      }
    } else {
      attributesMap[attributeName] = null;
    }
  }

  return attributesMap;
}

/**
 * Fetches all programs configured across all locations
 * @returns Promise resolving to a list of programs
 */
export const getAllPrograms = async (): Promise<Program[]> => {
  const response = await get<ProgramsResponse>(ALL_PROGRAMS_URL);
  return response.results;
};
