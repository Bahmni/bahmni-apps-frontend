import { mapInpatientError } from '../errors';

// The shared API client rethrows `new Error(message, { cause: axiosError })`; an Axios error is
// recognised by its `isAxiosError` flag, so no `axios` import is needed here.
const failedRequest = (
  status: number | undefined,
  data?: unknown,
  code?: string,
) => {
  const axiosError = Object.assign(new Error('Request failed'), {
    isAxiosError: true,
    code,
    response: status === undefined ? undefined : { status, data },
  });
  return Object.assign(
    new Error('The server encountered an error. Please try again later.'),
    { cause: axiosError },
  );
};

describe('mapInpatientError', () => {
  it.each([
    [403, 'forbidden', 'INPATIENT_DATA_ERROR_FORBIDDEN', false],
    [404, 'notFound', 'INPATIENT_DATA_ERROR_NOT_FOUND', false],
    [409, 'conflict', 'INPATIENT_DATA_ERROR_CONFLICT', true],
    [400, 'validation', 'INPATIENT_DATA_ERROR_VALIDATION', false],
    [401, 'unauthorized', 'INPATIENT_DATA_ERROR_UNAUTHORIZED', false],
    [405, 'unknown', 'INPATIENT_DATA_ERROR_UNKNOWN', true],
    [500, 'server', 'INPATIENT_DATA_ERROR_SERVER', true],
    [503, 'server', 'INPATIENT_DATA_ERROR_SERVER', true],
  ])(
    'DEF-DATA-05 / DEF-DATA-06 / BM-DATA-43: HTTP %i is classified as %s with its own message key and retry decision (403 is never silent)',
    (status, kind, messageKey, retryable) => {
      expect(mapInpatientError(failedRequest(status))).toEqual({
        kind,
        messageKey,
        retryable,
        status,
      });
    },
  );

  it('BM-DATA-43: no response is a network error, an aborted request a timeout, anything else unknown', () => {
    expect(mapInpatientError(failedRequest(undefined))).toEqual({
      kind: 'network',
      messageKey: 'INPATIENT_DATA_ERROR_NETWORK',
      retryable: true,
    });
    expect(
      mapInpatientError(failedRequest(undefined, undefined, 'ECONNABORTED')),
    ).toEqual({
      kind: 'timeout',
      messageKey: 'INPATIENT_DATA_ERROR_TIMEOUT',
      retryable: true,
    });
    expect(mapInpatientError(new Error('boom'))).toEqual({
      kind: 'unknown',
      messageKey: 'INPATIENT_DATA_ERROR_UNKNOWN',
      retryable: true,
    });
    expect(mapInpatientError('boom').kind).toBe('unknown');
    expect(mapInpatientError(null).kind).toBe('unknown');
  });

  it('BM-DATA-43: the patient-not-found message thrown by the shared patient service is notFound', () => {
    expect(mapInpatientError(new Error('ERROR_PATIENT_NOT_FOUND')).kind).toBe(
      'notFound',
    );
  });

  it('BM-DATA-55: a 500 takes the server message from the response body (text after the first colon, after the bracketed wrapper), never from the generic error message', () => {
    const error = mapInpatientError(
      failedRequest(500, {
        error: {
          message: '[Error: Bed 5 is not available]: Bed 5 is not available',
        },
      }),
    );

    expect(error).toEqual({
      kind: 'server',
      messageKey: 'INPATIENT_DATA_ERROR_SERVER',
      retryable: true,
      status: 500,
      serverMessage: 'Bed 5 is not available',
    });
  });

  it('BM-DATA-55: a 409 takes the text after the first colon; a 403 keeps its full text', () => {
    expect(
      mapInpatientError(
        failedRequest(409, {
          error: { message: 'Duplicate: Tag already set' },
        }),
      ).serverMessage,
    ).toBe('Tag already set');
    expect(
      mapInpatientError(
        failedRequest(403, {
          error: { message: 'Privileges required: Assign Beds' },
        }),
      ),
    ).toEqual({
      kind: 'forbidden',
      messageKey: 'INPATIENT_DATA_ERROR_FORBIDDEN',
      retryable: false,
      status: 403,
      serverMessage: 'Privileges required: Assign Beds',
    });
  });

  it('BM-DATA-55: falls back to a string error, then to data.message, trims, and cuts to 200 characters', () => {
    expect(
      mapInpatientError(failedRequest(400, { error: '  Bad bed  ' }))
        .serverMessage,
    ).toBe('Bad bed');
    expect(
      mapInpatientError(failedRequest(400, { message: 'Invalid patient' }))
        .serverMessage,
    ).toBe('Invalid patient');
    expect(
      mapInpatientError(failedRequest(400, { error: 'x'.repeat(250) }))
        .serverMessage,
    ).toHaveLength(200);
  });

  it('BM-DATA-55: a request without a usable body has no server message', () => {
    expect(mapInpatientError(failedRequest(500)).serverMessage).toBeUndefined();
    expect(
      mapInpatientError(failedRequest(500, {})).serverMessage,
    ).toBeUndefined();
    expect(
      mapInpatientError(failedRequest(500, { error: { message: '   ' } }))
        .serverMessage,
    ).toBeUndefined();
    expect(
      mapInpatientError(
        failedRequest(500, '<html><body>Internal Server Error</body></html>'),
      ).serverMessage,
    ).toBeUndefined();
  });
});
