import axios, { AxiosError } from 'axios';
import {
  getFormattedError,
  getErrorKind,
  getValidationMessage,
} from '../utils';

describe('getFormattedError', () => {
  // Mock axios.isAxiosError to properly detect our mock errors
  beforeEach(() => {
    jest.spyOn(axios, 'isAxiosError').mockImplementation((error: any) => {
      return error && typeof error === 'object' && 'response' in error;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('FHIR OperationOutcome errors', () => {
    it('should detect and return translation key for duplicate medication error', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [
              {
                severity: 'error',
                code: 'invalid',
                diagnostics:
                  'Order.cannot.have.more.than.one active medication order',
              },
            ],
          },
        },
      } as AxiosError;

      const result = getFormattedError(fhirError);

      expect(result).toEqual({
        title: 'Bad Request',
        message: 'ERROR_DUPLICATE_ACTIVE_MEDICATION',
      });
    });

    it('maps the open medication order message to its translation key', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [
              {
                severity: 'error',
                code: 'processing',
                diagnostics:
                  'Error occurred while processing bundle entry [urn:uuid:abc-123]. An order for Amoxicillin Oral suspension 250mg is already open for this patient.',
              },
            ],
          },
        },
      } as AxiosError;

      expect(getFormattedError(fhirError)).toEqual({
        title: 'Bad Request',
        message: 'ERROR_OPEN_MEDICATION_ORDER_EXISTS',
      });
    });

    it('maps a bundle entry failure carrying ORDER_CANCELLED to its translation key', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [
              {
                severity: 'error',
                code: 'processing',
                diagnostics:
                  'Error occurred while processing bundle entry [urn:uuid:1]. ORDER_CANCELLED: The order has been cancelled. No further updates are allowed.',
              },
            ],
          },
        },
      } as AxiosError;

      expect(getFormattedError(fhirError)).toEqual({
        title: 'Bad Request',
        message: 'ERROR_ORDER_CANCELLED',
      });
    });

    it.each([
      'CANCEL_ALL_TASKS_COMPLETED: All tasks of order o-1 are already completed and the order cannot be cancelled',
      'CANCEL_REPORT_SUBMITTED: The report for order o-1 is already submitted and the order cannot be cancelled',
    ])(
      'maps a bundle entry failure "%s" to the order completed key',
      (diagnostics) => {
        const fhirError = {
          response: {
            status: 400,
            data: {
              resourceType: 'OperationOutcome',
              issue: [{ severity: 'error', code: 'processing', diagnostics }],
            },
          },
        } as AxiosError;

        expect(getFormattedError(fhirError).message).toBe(
          'ERROR_ORDER_COMPLETED',
        );
      },
    );

    it('maps the duplicate Admit order message to its translation key', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [
              {
                severity: 'error',
                code: 'processing',
                diagnostics:
                  'Error occurred while processing bundle entry [urn:uuid:abc-123]. An active Admit Patient order already exists for this visit',
              },
            ],
          },
        },
      } as AxiosError;

      const result = getFormattedError(fhirError);

      expect(result).toEqual({
        title: 'Bad Request',
        message: 'DISPOSITION_ACTIVE_ADMIT_ORDER_EXISTS',
      });
    });

    it('maps the duplicate Discharge order message to its translation key', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [
              {
                severity: 'error',
                code: 'processing',
                diagnostics:
                  'An active Discharge Patient order already exists for this visit',
              },
            ],
          },
        },
      } as AxiosError;

      const result = getFormattedError(fhirError);

      expect(result).toEqual({
        title: 'Bad Request',
        message: 'DISPOSITION_ACTIVE_DISCHARGE_ORDER_EXISTS',
      });
    });

    it('maps the duplicate Transfer order message to its translation key', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [
              {
                severity: 'error',
                code: 'processing',
                diagnostics:
                  'An active Transfer Patient order already exists for this visit',
              },
            ],
          },
        },
      } as AxiosError;

      expect(getFormattedError(fhirError)).toEqual({
        title: 'Bad Request',
        message: 'DISPOSITION_ACTIVE_TRANSFER_ORDER_EXISTS',
      });
    });

    it('maps the duplicate Undo Discharge order message to its translation key', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [
              {
                severity: 'error',
                code: 'processing',
                diagnostics:
                  'An active Undo Discharge order already exists for this visit',
              },
            ],
          },
        },
      } as AxiosError;

      expect(getFormattedError(fhirError)).toEqual({
        title: 'Bad Request',
        message: 'DISPOSITION_ACTIVE_UNDO_DISCHARGE_ORDER_EXISTS',
      });
    });

    it('does not surface raw diagnostics for unrecognised FHIR OperationOutcome errors', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [
              {
                severity: 'error',
                code: 'processing',
                diagnostics: 'Some other validation error',
              },
            ],
          },
        },
      } as AxiosError;

      const result = getFormattedError(fhirError);

      expect(result).toEqual({
        title: 'Bad Request',
        message:
          'Invalid input parameters. Please check your request and try again.',
      });
    });

    it('falls back to the generic message when the OperationOutcome has no diagnostics at all', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [{ severity: 'error', code: 'invalid' }],
          },
        },
      } as AxiosError;

      const result = getFormattedError(fhirError);

      expect(result).toEqual({
        title: 'Bad Request',
        message:
          'Invalid input parameters. Please check your request and try again.',
      });
    });

    it('should handle FHIR OperationOutcome with custom backend message', () => {
      const fhirError = {
        response: {
          status: 400,
          data: {
            resourceType: 'OperationOutcome',
            issue: [],
            message: 'Custom error message from backend',
          },
        },
      } as AxiosError;

      const result = getFormattedError(fhirError);

      expect(result).toEqual({
        title: 'Bad Request',
        message: 'Custom error message from backend',
      });
    });
  });

  describe('patient resource not found', () => {
    const patientUrl =
      '/openmrs/ws/fhir2/R4/Patient/0113da7b-09ee-481f-bbbf-a02ad9fb4a58';

    it.each([400, 404])(
      'returns ERROR_PATIENT_NOT_FOUND when the patient resource fetch fails with %s',
      (status) => {
        const error = {
          config: { url: patientUrl },
          response: { status, data: {}, config: { url: patientUrl } },
        } as unknown as AxiosError;

        expect(getFormattedError(error)).toEqual({
          title: 'Error',
          message: 'ERROR_PATIENT_NOT_FOUND',
        });
      },
    );

    it('does not classify a 500 on the patient resource as not-found (real server error is preserved)', () => {
      const error = {
        response: {
          status: 500,
          data: {},
          config: { url: patientUrl },
        },
      } as unknown as AxiosError;

      expect(getFormattedError(error)).toEqual({
        title: 'Server Error',
        message: 'The server encountered an error. Please try again later.',
      });
    });

    it('does not classify a 401 on the patient resource as not-found', () => {
      const error = {
        response: {
          status: 401,
          data: {},
          config: { url: patientUrl },
        },
      } as unknown as AxiosError;

      expect(getFormattedError(error).message).not.toBe(
        'ERROR_PATIENT_NOT_FOUND',
      );
    });

    it('does not classify a non-patient 400 as patient-not-found', () => {
      const error = {
        response: {
          status: 400,
          data: {},
          config: { url: '/openmrs/ws/fhir2/R4/MedicationRequest?patient=x' },
        },
      } as unknown as AxiosError;

      expect(getFormattedError(error)).toEqual({
        title: 'Bad Request',
        message:
          'Invalid input parameters. Please check your request and try again.',
      });
    });

    // The patient photo lives under the patient resource URL. A missing photo
    // must not be reported as a missing patient.
    it('does not classify a 404 on a patient sub-resource as patient-not-found', () => {
      const error = {
        response: {
          status: 404,
          data: {},
          config: { url: `${patientUrl}/$photo`, method: 'get' },
        },
      } as unknown as AxiosError;

      expect(getFormattedError(error).message).not.toBe(
        'ERROR_PATIENT_NOT_FOUND',
      );
    });

    // updateFhirPatient PUTs to this exact URL, so a validation failure while
    // editing a patient must keep its own message.
    it('does not classify a 400 on a patient update as patient-not-found', () => {
      const error = {
        response: {
          status: 400,
          data: {},
          config: { url: patientUrl, method: 'put' },
        },
      } as unknown as AxiosError;

      expect(getFormattedError(error).message).not.toBe(
        'ERROR_PATIENT_NOT_FOUND',
      );
    });

    it('classifies an explicit GET on the patient resource as patient-not-found', () => {
      const error = {
        response: {
          status: 404,
          data: {},
          config: { url: patientUrl, method: 'get' },
        },
      } as unknown as AxiosError;

      expect(getFormattedError(error)).toEqual({
        title: 'Error',
        message: 'ERROR_PATIENT_NOT_FOUND',
      });
    });
  });

  describe('EoC lock error', () => {
    const lockedOutcome = (status: number) =>
      ({
        response: {
          status,
          data: {
            resourceType: 'OperationOutcome',
            issue: [
              {
                severity: 'error',
                code: 'conflict',
                diagnostics:
                  'EoC is locked. To perform any action, please reopen it.',
                details: {
                  coding: [
                    {
                      system: 'http://iom.org/fhir/CodeSystem/error-code',
                      code: 'EOC_LOCKED',
                    },
                  ],
                },
              },
            ],
          },
        },
      }) as AxiosError;

    it('should map a FHIR 409 carrying the EOC_LOCKED code to the translation key', () => {
      expect(getFormattedError(lockedOutcome(409))).toEqual({
        title: 'Conflict',
        message: 'ERROR_EOC_LOCKED',
      });
    });

    it('should map a REST 409 body with error EOC_LOCKED to the translation key', () => {
      const error = {
        response: {
          status: 409,
          data: { error: 'EOC_LOCKED', message: 'EoC is locked.' },
        },
      } as AxiosError;

      expect(getFormattedError(error).message).toBe('ERROR_EOC_LOCKED');
    });

    it('should show the backend message for a 409 without the EOC_LOCKED code', () => {
      const error = {
        response: {
          status: 409,
          data: { error: 'Identifier already exists' },
        },
      } as AxiosError;

      expect(getFormattedError(error)).toEqual({
        title: 'Conflict',
        message: 'Identifier already exists',
      });
    });

    it('should fall back to a generic message for a 409 with no body', () => {
      const error = { response: { status: 409, data: {} } } as AxiosError;

      expect(getFormattedError(error).message).toBe(
        'The request conflicts with the current state. Please refresh and try again.',
      );
    });
  });

  describe('HTTP status errors', () => {
    it('should handle 401 Unauthorized error', () => {
      const error = {
        response: {
          status: 401,
          data: {},
        },
      } as AxiosError;

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Unauthorized',
        message:
          'You are not authorized to perform this action. Please log in again.',
      });
    });

    it('should handle 403 Forbidden error with no backend message', () => {
      const error = {
        response: {
          status: 403,
          data: {},
        },
      } as AxiosError;

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Forbidden',
        message: 'You are not authorized to perform this action.',
      });
    });

    it('should handle 403 Forbidden error with backend message', () => {
      const error = {
        response: {
          status: 403,
          data: {
            error: {
              message: "User doesn't have Get Patient Photo privilege",
            },
          },
        },
      } as AxiosError;

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Forbidden',
        message: "User doesn't have Get Patient Photo privilege",
      });
    });

    it('should handle 404 Not Found error', () => {
      const error = {
        response: {
          status: 404,
          data: {},
        },
      } as AxiosError;

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Not Found',
        message: 'The requested resource was not found.',
      });
    });

    it('should handle 500 Server Error', () => {
      const error = {
        response: {
          status: 500,
          data: {},
        },
      } as AxiosError;

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Server Error',
        message: 'The server encountered an error. Please try again later.',
      });
    });

    it('should handle 503 Service Unavailable', () => {
      const error = {
        response: {
          status: 503,
          data: {},
        },
      } as AxiosError;

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Server Error',
        message: 'The server encountered an error. Please try again later.',
      });
    });
  });

  describe('Other error types', () => {
    it('should handle string errors', () => {
      const error = 'Something went wrong';

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Error',
        message: 'Something went wrong',
      });
    });

    it('should handle Error instances', () => {
      const error = new Error('Test error message');

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Error',
        message: 'Test error message',
      });
    });

    // These use real AxiosError instances (not plain object literals). A real
    // AxiosError is an `instanceof Error`, which previously short-circuited the
    // network/timeout branches. Constructing real instances guards against that
    // regression.
    it('should fall back to a generic message for network errors without a message', () => {
      jest.spyOn(axios, 'isAxiosError').mockReturnValue(true);
      const error = new axios.AxiosError();

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Network Error',
        message:
          'Unable to connect to the server. Please check your internet connection.',
      });
    });

    it('should handle request timeout (ECONNABORTED) errors', () => {
      jest.spyOn(axios, 'isAxiosError').mockReturnValue(true);
      const error = new axios.AxiosError(
        'timeout of 5000ms exceeded',
        'ECONNABORTED',
      );

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Request Timeout',
        message: 'Request timed out. Please try again.',
      });
    });

    it('should handle null/undefined errors', () => {
      const result = getFormattedError(null);

      expect(result).toEqual({
        title: 'Error',
        message: 'An unexpected error occurred',
      });
    });

    it('should handle unknown error types', () => {
      const error = { someUnknownProperty: 'value' };

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Error',
        message: 'An unknown error occurred',
      });
    });
  });

  describe('Backend error message extraction', () => {
    it('should extract error message from error.message property', () => {
      const error = {
        response: {
          status: 400,
          data: {
            error: {
              message: 'Backend validation failed',
            },
          },
        },
      } as AxiosError;

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Bad Request',
        message: 'Backend validation failed',
      });
    });

    it('should extract error message from direct message property', () => {
      const error = {
        response: {
          status: 400,
          data: {
            message: 'Direct message from backend',
          },
        },
      } as AxiosError;

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Bad Request',
        message: 'Direct message from backend',
      });
    });

    it('should prefer error.message over direct message', () => {
      const error = {
        response: {
          status: 400,
          data: {
            error: {
              message: 'Nested error message',
            },
            message: 'Direct message',
          },
        },
      } as AxiosError;

      const result = getFormattedError(error);

      expect(result).toEqual({
        title: 'Bad Request',
        message: 'Nested error message',
      });
    });
  });
});

describe('getErrorKind', () => {
  it('classifies a 401 response as unauthorized', () => {
    expect(
      getErrorKind(
        new AxiosError('', undefined, undefined, undefined, {
          status: 401,
        } as any),
      ),
    ).toBe('unauthorized');
  });

  it.each([
    ['a 401', 401, 'unauthorized'],
    ['a 503', 503, 'server'],
    ['a 404', 404, 'unknown'],
  ])(
    'looks through the cause of an error wrapping %s, as the api client rethrows it',
    (_, status, expected) => {
      const wrapped = new Error('Request failed', {
        cause: new AxiosError('', undefined, undefined, undefined, {
          status,
        } as any),
      });

      expect(getErrorKind(wrapped)).toBe(expected);
    },
  );

  it('classifies an error wrapping a timeout as timeout', () => {
    const wrapped = new Error('timeout', {
      cause: new AxiosError('timeout', 'ECONNABORTED'),
    });

    expect(getErrorKind(wrapped)).toBe('timeout');
  });

  it('classifies an error whose cause is not an Axios error as unknown', () => {
    expect(getErrorKind(new Error('boom', { cause: new Error('inner') }))).toBe(
      'unknown',
    );
    expect(getErrorKind(new Error('boom', { cause: 'text' }))).toBe('unknown');
  });

  it('classifies a 5xx response as server', () => {
    expect(
      getErrorKind(
        new AxiosError('', undefined, undefined, undefined, {
          status: 503,
        } as any),
      ),
    ).toBe('server');
  });

  it('classifies a timeout (ECONNABORTED) with no response as timeout', () => {
    expect(getErrorKind(new AxiosError('timeout', 'ECONNABORTED'))).toBe(
      'timeout',
    );
  });

  it('classifies an Axios error with no response as network', () => {
    expect(getErrorKind(new AxiosError('Network Error'))).toBe('network');
  });

  it('classifies a non-5xx/non-401 response (e.g. 400) as unknown', () => {
    expect(
      getErrorKind(
        new AxiosError('', undefined, undefined, undefined, {
          status: 400,
        } as any),
      ),
    ).toBe('unknown');
  });

  it('classifies a non-Axios error as unknown', () => {
    expect(getErrorKind(new Error('boom'))).toBe('unknown');
    expect(getErrorKind('some string')).toBe('unknown');
    expect(getErrorKind(null)).toBe('unknown');
  });
});

describe('getValidationMessage', () => {
  const axiosError = (status: number, data?: unknown) =>
    new AxiosError('Request failed', undefined, undefined, undefined, {
      status,
      data,
      statusText: '',
      headers: {},
      config: {} as never,
    });

  const wrapped = (message: string, cause: unknown) =>
    new Error(message, { cause });

  it('returns the backend explanation for an Axios 400', () => {
    expect(
      getValidationMessage(
        axiosError(400, {
          message: 'No medications prescribed for this visit',
        }),
      ),
    ).toBe('No medications prescribed for this visit');
  });

  it('returns the explanation from an error wrapping an Axios 400 as its cause', () => {
    expect(
      getValidationMessage(
        wrapped(
          'ignored wrapper text',
          axiosError(400, { error: { message: 'Visit has no orders' } }),
        ),
      ),
    ).toBe('Visit has no orders');
  });

  it('reuses the getFormattedError text, including its default for a 400 with no body', () => {
    const error = axiosError(400);
    expect(getValidationMessage(error)).toBe(getFormattedError(error).message);
  });

  it.each([401, 403, 404, 500, 503])(
    'returns undefined for an Axios %s',
    (status) => {
      expect(getValidationMessage(axiosError(status))).toBeUndefined();
      expect(
        getValidationMessage(wrapped('wrapped', axiosError(status))),
      ).toBeUndefined();
    },
  );

  it('returns undefined for an Axios error without a response', () => {
    expect(
      getValidationMessage(new AxiosError('Network Error')),
    ).toBeUndefined();
  });

  it.each([
    ['a string cause', 'some string'],
    ['a null cause', null],
    ['an undefined cause', undefined],
    ['a number cause', 42],
    ['a plain object resembling a response', { response: { status: 400 } }],
  ])('never throws and returns undefined for %s', (_label, cause) => {
    expect(getValidationMessage(wrapped('boom', cause))).toBeUndefined();
  });

  it('returns undefined for an error with no cause', () => {
    expect(getValidationMessage(new Error('boom'))).toBeUndefined();
  });

  it.each([null, undefined, 'a string', 400, {}])(
    'returns undefined for the non-error value %p',
    (value) => {
      expect(getValidationMessage(value)).toBeUndefined();
    },
  );
});
