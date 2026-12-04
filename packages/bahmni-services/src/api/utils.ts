import { AxiosRequestConfig } from 'axios';
import type { Bundle } from 'fhir/r4';
import { decode } from 'html-entities';
import { TEMPLATE_SERVICE_BASE } from '../templateService/constants';

/**
 * Recursively decodes HTML entities in response data
 * @param data - The data to decode
 * @returns The decoded data
 */
export const decodeHtmlEntities = (data: unknown): unknown => {
  if (typeof data === 'string') {
    return decode(data);
  }

  if (Array.isArray(data)) {
    return data.map((item) => decodeHtmlEntities(item));
  }

  if (data && typeof data === 'object' && data !== null) {
    const decoded: { [key: string]: unknown } = {};
    for (const [key, value] of Object.entries(data)) {
      decoded[key] = decodeHtmlEntities(value);
    }
    return decoded;
  }
  return data;
};

/**
 * Checks if URL matches OpenMRS Web Service REST API pattern
 * @param url - The URL to check
 * @returns True if URL is OpenMRS Web Service REST API
 */
export const isOpenMRSWebServiceApi = (url: string): boolean => {
  return url.includes('/openmrs/ws');
};

export const isTemplateServiceApi = (url: string): boolean => {
  return url.includes(TEMPLATE_SERVICE_BASE);
};

/**
 * Gets the URL from axios config safely
 * @param config - Axios request config
 * @returns The URL or empty string if not found
 */
export const getResponseUrl = (config: AxiosRequestConfig): string => {
  return config.url ?? config.baseURL ?? '';
};

export function getNextPageUrl(bundle: Bundle): string | undefined {
  const next = bundle.link?.find((l) => l.relation === 'next')?.url;
  if (!next) return undefined;
  const { pathname, search } = new URL(next, 'https://placeholder');
  return `${pathname}${search}`;
}
