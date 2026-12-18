import { getErrorKind, PATIENT_NOT_FOUND_ERROR_KEY } from '@bahmni/services';
import { MAX_SERVER_MESSAGE_LENGTH } from '../constants/data';

export type InpatientErrorKind =
  | 'forbidden'
  | 'notFound'
  | 'unauthorized'
  | 'conflict'
  | 'validation'
  | 'server'
  | 'network'
  | 'timeout'
  | 'invalidInput'
  | 'locationMissing'
  | 'unknown';

export interface InpatientError {
  kind: InpatientErrorKind;
  messageKey: string;
  /** A retry only helps for transient failures (conflict, server, network, timeout, unknown). */
  retryable: boolean;
  status?: number;
  serverMessage?: string;
}

const MESSAGE_KEYS: Record<InpatientErrorKind, string> = {
  forbidden: 'INPATIENT_DATA_ERROR_FORBIDDEN',
  notFound: 'INPATIENT_DATA_ERROR_NOT_FOUND',
  unauthorized: 'INPATIENT_DATA_ERROR_UNAUTHORIZED',
  conflict: 'INPATIENT_DATA_ERROR_CONFLICT',
  validation: 'INPATIENT_DATA_ERROR_VALIDATION',
  server: 'INPATIENT_DATA_ERROR_SERVER',
  network: 'INPATIENT_DATA_ERROR_NETWORK',
  timeout: 'INPATIENT_DATA_ERROR_TIMEOUT',
  invalidInput: 'INPATIENT_DATA_ERROR_INVALID_INPUT',
  locationMissing: 'INPATIENT_DATA_ERROR_LOCATION_MISSING',
  unknown: 'INPATIENT_DATA_ERROR_UNKNOWN',
};

const RETRYABLE_KINDS: ReadonlySet<InpatientErrorKind> = new Set([
  'conflict',
  'server',
  'network',
  'timeout',
  'unknown',
]);

const STATUS_KINDS: Record<number, InpatientErrorKind> = {
  400: 'validation',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'notFound',
  409: 'conflict',
};

const HTTP_SERVER_ERROR = 500;
const HTTP_CONFLICT = 409;

/**
 * Thrown by a hook for a failure it derives itself (an invalid bed id, a missing login location) before any
 * request, so every failure of a query reaches consumers through the same `error` channel (FR-DATA-018, FR-DATA-033).
 */
export class InpatientDataError extends Error {
  readonly inpatientError: InpatientError;

  constructor(kind: InpatientErrorKind) {
    super(MESSAGE_KEYS[kind]);
    this.name = 'InpatientDataError';
    this.inpatientError = createInpatientError(kind);
  }
}

/** Builds an error the data layer raises itself (derived states such as `invalidInput`). */
export const createInpatientError = (
  kind: InpatientErrorKind,
): InpatientError => ({
  kind,
  messageKey: MESSAGE_KEYS[kind],
  retryable: RETRYABLE_KINDS.has(kind),
});

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : undefined;

/** The shared client rethrows `new Error(message, { cause: axiosError })`; read the response of either shape. */
const readResponse = (error: unknown) => {
  const direct = asRecord(asRecord(error)?.response);
  const wrapped = asRecord(asRecord(asRecord(error)?.cause)?.response);
  const response = direct ?? wrapped;
  const status = response?.status;
  return {
    status: typeof status === 'number' ? status : undefined,
    data: response?.data,
  };
};

/**
 * Legacy rule (`httpErrorInterceptor.js:26-32`): the readable text of a 500 or 409 follows the first colon;
 * a bracketed wrapper such as `[Error: text]: text` is stripped first.
 */
const textAfterColon = (message: string): string => {
  const wrapperEnd = message.startsWith('[') ? message.indexOf(']:') : -1;
  const start = wrapperEnd >= 0 ? wrapperEnd + 2 : message.indexOf(':') + 1;
  return message.slice(start).trim() || message;
};

const extractServerMessage = (
  data: unknown,
  status: number | undefined,
): string | undefined => {
  const body = asRecord(data);
  if (!body) return undefined;
  const nested = asRecord(body.error)?.message;
  let message: unknown;
  if (typeof nested === 'string') {
    const takeAfterColon =
      status === HTTP_SERVER_ERROR || status === HTTP_CONFLICT;
    message = takeAfterColon ? textAfterColon(nested) : nested;
  } else if (typeof body.error === 'string') {
    message = body.error;
  } else {
    message = body.message;
  }
  if (typeof message !== 'string') return undefined;
  return message.trim().slice(0, MAX_SERVER_MESSAGE_LENGTH) || undefined;
};

const classify = (
  error: unknown,
  status: number | undefined,
): InpatientErrorKind => {
  if (error instanceof Error && error.message === PATIENT_NOT_FOUND_ERROR_KEY) {
    return 'notFound';
  }
  if (status !== undefined) {
    if (STATUS_KINDS[status]) return STATUS_KINDS[status];
    if (status >= HTTP_SERVER_ERROR) return 'server';
  }
  return getErrorKind(error);
};

/**
 * Maps any failure to a localized message key, a retry-relevant kind and, when the body has one,
 * the server's own explanation (FR-DATA-030). Never reads `error.message` for display.
 */
export const mapInpatientError = (error: unknown): InpatientError => {
  if (error instanceof InpatientDataError) return error.inpatientError;
  const { status, data } = readResponse(error);
  const kind = classify(error, status);
  const serverMessage = extractServerMessage(data, status);
  return {
    ...createInpatientError(kind),
    ...(status !== undefined && { status }),
    ...(serverMessage !== undefined && { serverMessage }),
  };
};
