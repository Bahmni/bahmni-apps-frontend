import { get } from '@bahmni/services';
import { LIST_PAGE_LIMIT } from '../constants/data';

interface PagedResponse<T> {
  results?: T[];
  links?: Array<{ rel: string; uri: string }>;
}

/** The server may answer an absolute URI (or a different scheme behind a proxy): request it as a same-origin path. */
const toRequestPath = (uri: string): string => {
  const { pathname, search } = new URL(uri, window.location.origin);
  return `${pathname}${search}`;
};

/**
 * Requests a paged list with an explicit `limit` and follows `links[rel=next]` until none remains, so the
 * list is complete whatever page size the server caps at (FR-DATA-039).
 */
export const getAllPages = async <T>(
  url: string,
  params: Record<string, string | number> = {},
): Promise<T[]> => {
  const results: T[] = [];
  let page = await get<PagedResponse<T>>(url, {
    params: { ...params, limit: LIST_PAGE_LIMIT },
  });
  for (;;) {
    results.push(...(page.results ?? []));
    const next = page.links?.find((link) => link.rel === 'next')?.uri;
    if (!next) return results;
    page = await get<PagedResponse<T>>(toRequestPath(next));
  }
};
