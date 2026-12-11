import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { EOC_LOCKED_ERROR_KEY, getFormattedError } from '../errorHandling';
import { dispatchEocLocked } from '../events/eocLockedEvent';
import { BINARY_RESPONSE_TYPES, LEGACY_LOGIN_REDIRECT_PATH } from './constants';
import {
  decodeHtmlEntities,
  isOpenMRSWebServiceApi,
  isTemplateServiceApi,
  getResponseUrl,
} from './utils';

/**
 * Request options accepted by the api helpers: Axios' own config plus a
 * per-request opt-out of the 401 -> login redirect. For calls made on (or
 * about) the login page itself, where a 401 is an expected answer and
 * redirecting would loop the user back to where they already are.
 *
 * Declared here instead of augmenting axios' AxiosRequestConfig: a merge must
 * repeat that interface's `<D = any>` type parameter, which the repo's lint
 * rules forbid.
 */
export interface ApiRequestConfig extends AxiosRequestConfig {
  skipAuthRedirect?: boolean;
}

const client: AxiosInstance = axios.create();

// Request interceptor
client.interceptors.request.use(
  function (config) {
    return config;
  },
  function (error) {
    const { message } = getFormattedError(error);
    throw new Error(message);
  },
);

// Response interceptor
client.interceptors.response.use(
  function (response) {
    try {
      const url = getResponseUrl(response.config);
      if (
        isOpenMRSWebServiceApi(url) &&
        !isTemplateServiceApi(url) &&
        !BINARY_RESPONSE_TYPES.includes(response.config.responseType as string)
      ) {
        response.data = decodeHtmlEntities(response.data);
      }
      return response;
    } catch (error) {
      const { message } = getFormattedError(error);
      throw new Error(message);
    }
  },
  async function (error) {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !(error.config as ApiRequestConfig | undefined)?.skipAuthRedirect
    ) {
      globalThis.location.href = LEGACY_LOGIN_REDIRECT_PATH;
      throw error;
    }
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      try {
        const text = await (error.response.data as Blob).text();
        error.response.data = JSON.parse(text);
      } catch {
        // leave as blob if unparseable
      }
    }
    const { message } = getFormattedError(error);
    // Keep the original error so callers that need the HTTP status (for
    // example to tell a validation failure from an outage) can still read it.
    if (message === EOC_LOCKED_ERROR_KEY) {
      dispatchEocLocked();
    }
    throw new Error(message, { cause: error });
  },
);

export default client;
