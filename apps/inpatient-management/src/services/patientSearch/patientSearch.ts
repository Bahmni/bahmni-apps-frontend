import { get } from '@bahmni/services';
import { LUCENE_SEARCH_URL } from './constants';
import type {
  PatientLuceneParams,
  PatientLuceneResponse,
  PatientSearchArgs,
} from './models';

/**
 * GET bahmni/search/patient/lucene: the patients matching a name or any identifier (the "All" queue). Always the
 * first page; the optional filter-out attribute pair comes from the deployment config. A response without a
 * `pageOfResults` array gives no rows (FR-QUEUE-021, FR-QUEUE-023).
 */
export const searchPatientsForQueues = async ({
  term,
  loginLocationUuid,
  filterOut,
}: PatientSearchArgs): Promise<Array<Record<string, unknown>>> => {
  const trimmed = term.trim();
  const params: PatientLuceneParams = {
    filterOnAllIdentifiers: true,
    q: trimmed,
    startIndex: 0,
    identifier: trimmed,
    loginLocationUuid,
    ...(filterOut?.attrName &&
      filterOut.attrValue && {
        attributeToFilterOut: filterOut.attrName,
        attributeValueToFilterOut: filterOut.attrValue,
      }),
  };
  const response = await get<PatientLuceneResponse | null>(LUCENE_SEARCH_URL, {
    params,
  });
  return Array.isArray(response?.pageOfResults) ? response.pageOfResults : [];
};
