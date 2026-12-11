import { get, post } from '../../api';
import { mockEnrollments, patientUUID, mockPrograms } from '../__mocks__/mocks';
import {
  PROGRAM_DETAILS_URL,
  PATIENT_PROGRAMS_URL,
  PATIENT_PROGRAMS_PAGE_URL,
  ALL_PROGRAMS_URL,
} from '../constants';
import {
  ProgramEnrollment,
  PatientProgramsResponse,
  ProgramsResponse,
} from '../model';
import {
  extractAttributes,
  getAllPrograms,
  getCurrentStateName,
  getPatientPrograms,
  getPatientProgramsPage,
  getProgramByUUID,
  updateProgramState,
} from '../programService';

jest.mock('../../api');

describe('programService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getPatientProgramEnrollments', () => {
    it('should fetch and return program enrollments for a valid patient UUID', async () => {
      const mockResponse: PatientProgramsResponse = {
        results: mockEnrollments,
      };

      (get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getPatientPrograms(patientUUID);

      expect(result).toEqual(mockResponse);
      expect(get).toHaveBeenCalledWith(PATIENT_PROGRAMS_URL(patientUUID));
    });

    it('should return empty array when no enrollments exist', async () => {
      const mockResponse: PatientProgramsResponse = { results: [] };

      (get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getPatientPrograms(patientUUID);

      expect(result).toEqual(mockResponse);
    });
  });

  describe('getProgramByUUID', () => {
    it('should fetch and return program enrollment for a valid program UUID', async () => {
      const programUUID = 'enrollment-1';
      const mockProgramEnrollment: ProgramEnrollment = mockEnrollments[0];

      (get as jest.Mock).mockResolvedValue(mockProgramEnrollment);

      const result = await getProgramByUUID(programUUID);

      expect(result).toEqual(mockProgramEnrollment);
      expect(get).toHaveBeenCalledWith(PROGRAM_DETAILS_URL(programUUID));
    });
  });

  describe('extractAttributes', () => {
    it('should extract return empty map if no attributes are provided', () => {
      const mockEnrollment: ProgramEnrollment = mockEnrollments[0];
      const result = extractAttributes(mockEnrollment, []);
      expect(result).toEqual({});
    });

    it('should extract attributes based on provided attribute names', () => {
      const mockEnrollment: ProgramEnrollment = {
        ...mockEnrollments[0],
      };

      const result = extractAttributes(mockEnrollment, [
        'ID_Number',
        'Patient Stage',
        'Treatment Date',
      ]);

      expect(result).toEqual({
        ID_Number: '123145',
        'Patient Stage': 'Initial Stage',
        'Treatment Date': new Date('2026-02-04T00:00:00.000+0000'),
      });
    });

    it('should return null if attribute does not exist for provided attribute names', () => {
      const mockEnrollment: ProgramEnrollment = {
        ...mockEnrollments[0],
      };

      const result = extractAttributes(mockEnrollment, [
        'Non_Existent_Attribute',
      ]);

      expect(result).toEqual({
        Non_Existent_Attribute: null,
      });
    });

    it('should convert ISO date string attribute values to Date objects', () => {
      const result = extractAttributes(mockEnrollments[0], ['Treatment Date']);

      expect(result['Treatment Date']).toBeInstanceOf(Date);
      expect((result['Treatment Date'] as Date).toISOString()).toBe(
        new Date('2026-02-04T00:00:00.000+0000').toISOString(),
      );
    });

    it('should keep non-date string attribute values as strings', () => {
      const result = extractAttributes(mockEnrollments[0], ['ID_Number']);

      expect(result['ID_Number']).toBe('123145');
    });
  });

  describe('getCurrentStateName', () => {
    it('should return null if there are no states', () => {
      const mockEnrollment: ProgramEnrollment = {
        ...mockEnrollments[0],
        states: [],
      };

      const result = getCurrentStateName(mockEnrollment);
      expect(result).toBeNull();
    });

    it('should return the latest state name if the program is completed', () => {
      const mockEnrollment: ProgramEnrollment = mockEnrollments[2];

      const result = getCurrentStateName(mockEnrollment);
      expect(result).toBe('Phase de continuation');
    });

    it('should return the active state name if the program is not completed', () => {
      const mockEnrollment: ProgramEnrollment = mockEnrollments[1];

      const result = getCurrentStateName(mockEnrollment);
      expect(result).toBe('In Progress');
    });

    it('should return SHORT name when available', () => {
      const result = getCurrentStateName(mockEnrollments[1]);
      expect(result).toBe('In Progress');
    });

    it('should return FULLY_SPECIFIED name when SHORT not available', () => {
      const result = getCurrentStateName(mockEnrollments[2]);
      expect(result).toBe('Phase de continuation');
    });

    it('should fallback to display when names array is empty', () => {
      const result = getCurrentStateName(mockEnrollments[3]);
      expect(result).toBe('Initial Treatment');
    });
  });

  describe('updateProgramState', () => {
    it('should successfully update program state', async () => {
      const programEnrollmentUUID = 'enrollment-1';
      const stateConceptUUID = 'concept-state-1';
      const mockUpdatedEnrollment: ProgramEnrollment = {
        ...mockEnrollments[0],
        uuid: programEnrollmentUUID,
      };

      (post as jest.Mock).mockResolvedValue(mockUpdatedEnrollment);

      const result = await updateProgramState(
        programEnrollmentUUID,
        stateConceptUUID,
      );

      expect(result).toEqual(mockUpdatedEnrollment);
      expect(post).toHaveBeenCalledWith(
        `/openmrs/ws/rest/v1/bahmniprogramenrollment/${programEnrollmentUUID}`,
        {
          uuid: programEnrollmentUUID,
          states: [
            {
              state: { uuid: stateConceptUUID },
            },
          ],
        },
      );
    });

    it('should call post with correct URL and body structure', async () => {
      const programEnrollmentUUID = 'enrollment-2';
      const stateConceptUUID = 'workflow-state-2';

      (post as jest.Mock).mockResolvedValue(mockEnrollments[1]);

      await updateProgramState(programEnrollmentUUID, stateConceptUUID);

      expect(post).toHaveBeenCalledTimes(1);
      expect(post).toHaveBeenCalledWith(
        `/openmrs/ws/rest/v1/bahmniprogramenrollment/${programEnrollmentUUID}`,
        expect.objectContaining({
          uuid: programEnrollmentUUID,
          states: expect.arrayContaining([
            expect.objectContaining({
              state: { uuid: stateConceptUUID },
            }),
          ]),
        }),
      );
    });

    it('should send the outcome with the new state when one is given', async () => {
      (post as jest.Mock).mockResolvedValue(mockEnrollments[0]);

      await updateProgramState(
        'enrollment-1',
        'cancelled-state',
        'reason-uuid',
      );

      expect(post).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/bahmniprogramenrollment/enrollment-1',
        {
          uuid: 'enrollment-1',
          states: [{ state: { uuid: 'cancelled-state' } }],
          outcome: 'reason-uuid',
        },
      );
    });

    it('should not send an outcome when none is given', async () => {
      (post as jest.Mock).mockResolvedValue(mockEnrollments[0]);

      await updateProgramState('enrollment-1', 'finalized-state');

      expect(post).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/bahmniprogramenrollment/enrollment-1',
        {
          uuid: 'enrollment-1',
          states: [{ state: { uuid: 'finalized-state' } }],
        },
      );
    });

    it('should send the reason inside the posted state', async () => {
      (post as jest.Mock).mockResolvedValue(mockEnrollments[0]);

      await updateProgramState(
        'enrollment-1',
        'completed-state',
        undefined,
        '2026-11-17T07:36:31.847+0530',
        'reopen-reason-1',
      );

      expect(post).toHaveBeenCalledWith(
        '/openmrs/ws/rest/v1/bahmniprogramenrollment/enrollment-1',
        {
          uuid: 'enrollment-1',
          states: [
            {
              state: { uuid: 'completed-state' },
              startDate: '2026-11-17T07:36:31.847+0530',
              reason: 'reopen-reason-1',
            },
          ],
        },
      );
      const body = (post as jest.Mock).mock.calls[0][1];
      expect('outcome' in body).toBe(false);
      expect('stateTransitionReason' in body).toBe(false);
    });

    it('should not send a reason when none is given', async () => {
      (post as jest.Mock).mockResolvedValue(mockEnrollments[0]);

      await updateProgramState('enrollment-1', 'cancelled-state', 'reason-1');

      const body = (post as jest.Mock).mock.calls[0][1];
      expect(body.states[0]).toEqual({ state: { uuid: 'cancelled-state' } });
      expect('stateTransitionReason' in body).toBe(false);
    });

    it('should not send a start date when none is given', async () => {
      (post as jest.Mock).mockResolvedValue(mockEnrollments[0]);

      await updateProgramState('enrollment-1', 'cancelled-state', 'reason-1');

      const body = (post as jest.Mock).mock.calls[0][1];
      expect(body.states[0]).toEqual({ state: { uuid: 'cancelled-state' } });
      expect('startDate' in body.states[0]).toBe(false);
    });

    it('should handle API errors correctly', async () => {
      const programEnrollmentUUID = 'enrollment-1';
      const stateConceptUUID = 'invalid-state-uuid';
      const mockError = new Error('Failed to update program state');

      (post as jest.Mock).mockRejectedValue(mockError);

      await expect(
        updateProgramState(programEnrollmentUUID, stateConceptUUID),
      ).rejects.toThrow('Failed to update program state');
    });
  });

  describe('getPatientProgramsPage', () => {
    it('should fetch page 1 with default count', async () => {
      const mockResponse: PatientProgramsResponse = {
        results: mockEnrollments.slice(0, 1),
        totalCount: 10,
      };
      (get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getPatientProgramsPage(patientUUID);

      expect(get).toHaveBeenCalledWith(
        PATIENT_PROGRAMS_PAGE_URL(patientUUID, 15, 0),
      );
      expect(result.programs).toEqual(mockEnrollments.slice(0, 1));
      expect(result.total).toBe(10);
    });

    it('should calculate correct startIndex for page 2', async () => {
      const mockResponse: PatientProgramsResponse = {
        results: [],
        totalCount: 20,
      };
      (get as jest.Mock).mockResolvedValue(mockResponse);

      await getPatientProgramsPage(patientUUID, 5, 2);

      expect(get).toHaveBeenCalledWith(
        PATIENT_PROGRAMS_PAGE_URL(patientUUID, 5, 5),
      );
    });

    it('should calculate correct startIndex for page 3 with count 10', async () => {
      const mockResponse: PatientProgramsResponse = {
        results: [],
        totalCount: 30,
      };
      (get as jest.Mock).mockResolvedValue(mockResponse);

      await getPatientProgramsPage(patientUUID, 10, 3);

      expect(get).toHaveBeenCalledWith(
        PATIENT_PROGRAMS_PAGE_URL(patientUUID, 10, 20),
      );
    });

    it('should return totalCount from response when available', async () => {
      const mockResponse: PatientProgramsResponse = {
        results: mockEnrollments.slice(0, 2),
        totalCount: 42,
      };
      (get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getPatientProgramsPage(patientUUID, 15, 1);

      expect(result.total).toBe(42);
    });

    it('should return undefined total when totalCount is absent', async () => {
      const mockResponse: PatientProgramsResponse = {
        results: mockEnrollments.slice(0, 2),
      };
      (get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getPatientProgramsPage(patientUUID, 15, 1);

      expect(result.total).toBeUndefined();
    });

    it('should return empty programs when no enrollments exist', async () => {
      const mockResponse: PatientProgramsResponse = {
        results: [],
        totalCount: 0,
      };
      (get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getPatientProgramsPage(patientUUID);

      expect(result.programs).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should propagate API errors', async () => {
      (get as jest.Mock).mockRejectedValue(new Error('Network error'));

      await expect(getPatientProgramsPage(patientUUID)).rejects.toThrow(
        'Network error',
      );
    });
  });

  describe('getAllPrograms', () => {
    it('should call get with ALL_PROGRAMS_URL', async () => {
      const mockResponse: ProgramsResponse = { results: mockPrograms };
      (get as jest.Mock).mockResolvedValue(mockResponse);

      await getAllPrograms();

      expect(get).toHaveBeenCalledWith(ALL_PROGRAMS_URL);
    });

    it('should return the results from the response', async () => {
      const mockResponse: ProgramsResponse = { results: mockPrograms };
      (get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getAllPrograms();

      expect(result).toEqual(mockPrograms);
    });

    it('should return an empty array when no programs exist', async () => {
      const mockResponse: ProgramsResponse = { results: [] };
      (get as jest.Mock).mockResolvedValue(mockResponse);

      const result = await getAllPrograms();

      expect(result).toEqual([]);
    });

    it('should propagate API errors', async () => {
      (get as jest.Mock).mockRejectedValue(new Error('Network error'));

      await expect(getAllPrograms()).rejects.toThrow('Network error');
    });
  });
});
