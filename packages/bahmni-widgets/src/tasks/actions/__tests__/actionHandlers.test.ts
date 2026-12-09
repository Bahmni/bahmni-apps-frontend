import { getPatientObservationsBundle } from '@bahmni/services';
import { QueryClient } from '@tanstack/react-query';
import {
  mockLaunchFormAction,
  mockTaskViewModelWithInput,
  mockTaskViewModelWithoutInput,
  mockTaskViewModelWithLabForm,
  mockTaskViewModelWithCaseInsensitiveForm,
  mockTaskViewModelWithNonexistentForm,
  mockObservationForms,
  mockUserPrivileges,
  mockEmptyUserPrivileges,
} from '../../__tests__/__mocks__/taskActionsMocks';
import { mockTaskWithFormInput } from '../../__tests__/__mocks__/taskListMocks';
import { isFormActionVisible } from '../../utils';
import { handleTaskAction } from '../actionHandlers';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getPatientObservationsBundle: jest.fn(),
}));

describe('isFormActionVisible', () => {
  describe('launchForm action type', () => {
    const generalFormTask = {
      ...mockTaskViewModelWithInput,
      fhirResource: {
        ...mockTaskViewModelWithInput.fhirResource,
        input: [
          {
            type: {
              coding: [
                {
                  code: 'form-name-input-type',
                  display: 'Form Name',
                },
              ],
            },
            valueString: 'General Form',
          },
        ],
      },
    };

    it.each([
      [
        'valid form with privileges',
        mockTaskViewModelWithInput,
        mockUserPrivileges,
        true,
      ],
      ['no input', mockTaskViewModelWithoutInput, mockUserPrivileges, false],
      [
        'nonexistent form',
        mockTaskViewModelWithNonexistentForm,
        mockUserPrivileges,
        false,
      ],
      [
        'empty privileges',
        mockTaskViewModelWithInput,
        mockEmptyUserPrivileges,
        false,
      ],
      ['null privileges', mockTaskViewModelWithInput, null, false],
      [
        'case-insensitive form name',
        mockTaskViewModelWithCaseInsensitiveForm,
        mockUserPrivileges,
        true,
      ],
      [
        'form with no privileges configured',
        generalFormTask,
        mockUserPrivileges,
        true,
      ],
    ])('should handle %s', (_desc, task, privileges, expected) => {
      expect(
        isFormActionVisible(
          mockLaunchFormAction,
          task,
          mockObservationForms,
          privileges,
        ),
      ).toBe(expected);
    });
  });

  describe('unknown action types', () => {
    it('should return false for unknown action type', () => {
      const unknownAction = {
        ...mockLaunchFormAction,
        type: 'unknownType',
      };

      const visible = isFormActionVisible(
        unknownAction,
        mockTaskViewModelWithInput,
        mockObservationForms,
        mockUserPrivileges,
      );
      expect(visible).toBe(false);
    });
  });
});

describe('handleTaskAction', () => {
  let dispatchEventSpy: jest.SpyInstance;
  const queryClient = new QueryClient();

  beforeEach(() => {
    dispatchEventSpy = jest.spyOn(globalThis, 'dispatchEvent');
  });

  afterEach(() => {
    dispatchEventSpy.mockRestore();
  });

  describe('launchForm action type', () => {
    it('should dispatch startConsultation event with context and action', () => {
      handleTaskAction(
        mockLaunchFormAction,
        mockTaskViewModelWithInput,
        queryClient,
      );

      expect(dispatchEventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'startConsultation',
          detail: expect.objectContaining({
            context: expect.objectContaining({
              encounterType: 'consultation',
              formName: 'Vitals',
              directFormMode: true,
              basedOn: mockTaskViewModelWithInput.fhirResource,
            }),
            action: { type: 'create', resourceType: 'Observation' },
          }),
        }),
      );
    });

    it('should pass custom encounterType in context from handler config', () => {
      const customAction = {
        ...mockLaunchFormAction,
        handlerConfig: {
          ...mockLaunchFormAction.handlerConfig,
          encounterType: 'emergency',
        },
      };

      handleTaskAction(customAction, mockTaskViewModelWithInput, queryClient);

      expect(dispatchEventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: expect.objectContaining({
            context: expect.objectContaining({ encounterType: 'emergency' }),
          }),
        }),
      );
    });

    it.each([
      ['Vitals', mockTaskViewModelWithInput],
      ['Lab Tests', mockTaskViewModelWithLabForm],
      ['VITALS', mockTaskViewModelWithCaseInsensitiveForm],
      [null, mockTaskViewModelWithoutInput],
    ])(
      'should extract form name %s from task into context.formName',
      (expectedFormName, task) => {
        handleTaskAction(mockLaunchFormAction, task, queryClient);

        expect(dispatchEventSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            detail: expect.objectContaining({
              context: expect.objectContaining({ formName: expectedFormName }),
            }),
          }),
        );
      },
    );
  });

  describe('unknown action types', () => {
    it('should not dispatch event for unknown action type', () => {
      const unknownAction = {
        ...mockLaunchFormAction,
        type: 'unknownType',
      };

      handleTaskAction(unknownAction, mockTaskViewModelWithInput, queryClient);

      expect(dispatchEventSpy).not.toHaveBeenCalled();
    });
  });
});

describe('handleTaskAction editForm', () => {
  const editAction = {
    type: 'editForm',
    label: 'TASK_ACTION_EDIT_FORM_KEY',
    handlerConfig: { formInputCode: 'form-name-input-type' },
  } as never;
  const task = {
    ...mockTaskWithFormInput,
    fhirResource: {
      ...mockTaskWithFormInput.fhirResource,
      for: { reference: 'Patient/patient-uuid' },
    },
  };
  const obs = (id: string, enc: string, form: string, at: string) => ({
    resource: {
      resourceType: 'Observation',
      id,
      status: 'final',
      code: { text: id },
      effectiveDateTime: at,
      encounter: { reference: `Encounter/${enc}` },
      extension: [
        {
          url: 'http://fhir.bahmni.org/ext/observation/form-namespace-path',
          valueString: `Bahmni^${form}.1/1-0`,
        },
      ],
    },
  });
  let dispatchEventSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    dispatchEventSpy = jest.spyOn(globalThis, 'dispatchEvent');
  });
  afterEach(() => dispatchEventSpy.mockRestore());

  it('uses the latest EOC encounter that holds the task form', async () => {
    (getPatientObservationsBundle as jest.Mock).mockResolvedValue({
      entry: [
        obs('a', 'enc-old', 'Vitals', '2026-01-01T10:00:00Z'),
        obs('b', 'enc-new', 'Vitals', '2026-02-01T10:00:00Z'),
        obs('c', 'enc-other', 'Lab Tests', '2026-03-01T10:00:00Z'),
      ],
    });

    await handleTaskAction(editAction, task, new QueryClient(), [
      'enc-old',
      'enc-new',
      'enc-other',
    ]);

    expect(getPatientObservationsBundle).toHaveBeenCalledWith(
      'patient-uuid',
      undefined,
      undefined,
      ['enc-old', 'enc-new', 'enc-other'],
    );
    expect(dispatchEventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({
          context: expect.objectContaining({
            encounter: { resourceType: 'Encounter', id: 'enc-new' },
          }),
        }),
      }),
    );
  });

  it.each([
    ['configured', 'Consultation', 'Consultation'],
    ['not configured', undefined, undefined],
  ])(
    'passes the handler encounterType when %s',
    async (_label, configured, expected) => {
      (getPatientObservationsBundle as jest.Mock).mockResolvedValue({
        entry: [],
      });
      const action = {
        type: 'editForm',
        label: 'TASK_ACTION_EDIT_FORM_KEY',
        handlerConfig: {
          formInputCode: 'form-name-input-type',
          ...(configured && { encounterType: configured }),
        },
      } as never;

      await handleTaskAction(action, task, new QueryClient(), ['enc-1']);

      expect(dispatchEventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: expect.objectContaining({
            context: expect.objectContaining({ encounterType: expected }),
            action: { type: 'update', resourceType: 'Observation' },
          }),
        }),
      );
    },
  );

  it('uses the order observations, not the EOC encounters, when the task has basedOn', async () => {
    const orderTask = {
      ...task,
      fhirResource: {
        ...task.fhirResource,
        basedOn: [{ reference: 'ServiceRequest/sr-1' }],
      },
    };
    (getPatientObservationsBundle as jest.Mock).mockResolvedValue({
      entry: [
        obs('a', 'enc-old', 'Vitals', '2026-01-01T10:00:00Z'),
        obs('b', 'enc-order', 'Vitals', '2026-02-01T10:00:00Z'),
      ],
    });

    await handleTaskAction(editAction, orderTask, new QueryClient(), [
      'enc-eoc-1',
      'enc-eoc-2',
    ]);

    expect(getPatientObservationsBundle).toHaveBeenCalledWith(
      'patient-uuid',
      undefined,
      'sr-1',
      undefined,
    );
    expect(dispatchEventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({
          context: expect.objectContaining({
            encounter: { resourceType: 'Encounter', id: 'enc-order' },
          }),
        }),
      }),
    );
  });

  it('opens without a source encounter when no encounters are given', async () => {
    await handleTaskAction(editAction, task, new QueryClient(), []);

    expect(getPatientObservationsBundle).not.toHaveBeenCalled();
    expect(dispatchEventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({
          context: expect.objectContaining({ encounter: undefined }),
        }),
      }),
    );
  });
});
