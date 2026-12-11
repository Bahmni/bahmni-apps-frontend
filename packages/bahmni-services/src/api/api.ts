import { AxiosRequestConfig, AxiosResponse } from 'axios';
import client, { ApiRequestConfig } from './client';

/**
 * HTTP GET request
 * @param url - The URL to send the GET request to
 * @param options - Optional Axios request config, plus `skipAuthRedirect` to
 * keep a 401 from redirecting to the login page
 * @returns Promise resolving to the response data
 */
export const get = async <T = unknown>(
  url: string,
  options?: ApiRequestConfig,
): Promise<T> => {
  const response: AxiosResponse<T> = await client.get(url, options);
  return response.data;
};

/**
 * HTTP POST request
 * @param url - The URL to send the POST request to
 * @param data - The data to send in the request body
 * @param options - Optional Axios request config
 * @returns Promise resolving to the response data
 */
export const post = async <T = unknown, D = unknown>(
  url: string,
  data: D,
  options?: AxiosRequestConfig,
): Promise<T> => {
  const response: AxiosResponse<T> = await client.post(url, data, options);
  return response.data;
};

/**
 * HTTP PUT request
 * @param url - The URL to send the PUT request to
 * @param data - The data to send in the request body
 * @returns Promise resolving to the response data
 */
export const put = async <T = unknown, D = unknown>(
  url: string,
  data: D,
): Promise<T> => {
  const response: AxiosResponse<T> = await client.put(url, data);
  return response.data;
};

/**
 * HTTP PATCH request
 * @param url - The URL to send the PATCH request to
 * @param data - The data to send in the request body
 * @returns Promise resolving to the response data
 */
export const patch = async <T = unknown, D = unknown>(
  url: string,
  data: D,
): Promise<T> => {
  const response: AxiosResponse<T> = await client.patch(url, data);
  return response.data;
};

/**
 * HTTP DELETE request
 * @param url - The URL to send the DELETE request to
 * @param options - Optional Axios request config, plus `skipAuthRedirect` to
 * keep a 401 from redirecting to the login page
 * @returns Promise resolving to the response data
 */
export const del = async <T = unknown>(
  url: string,
  options?: ApiRequestConfig,
): Promise<T> => {
  const response: AxiosResponse<T> = await client.delete(url, options);
  return response.data;
};

/**
 * HTTP DELETE request returning the full Axios response (status, headers, data)
 * @param url - The URL to send the DELETE request to
 * @param options - Optional Axios request config
 * @returns Promise resolving to the full Axios response
 */
export const delWithFullResponse = async <T = unknown>(
  url: string,
  options?: AxiosRequestConfig,
): Promise<AxiosResponse<T>> => {
  return client.delete(url, options);
};
