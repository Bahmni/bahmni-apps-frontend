import { getIdentifierTypes } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { inpatientKeys } from '../constants/queryKeys';

/**
 * The name of the primary identifier type (for the "All" search placeholder), or `undefined` while loading, when the
 * request fails or when no type is primary: the caller then shows the fallback text (FR-QUEUE-034).
 */
export const usePrimaryIdentifierLabel = (): string | undefined =>
  useQuery({
    queryKey: inpatientKeys.identifierTypes(),
    queryFn: getIdentifierTypes,
    select: (types) => types.find((type) => type.primary === true)?.name,
  }).data;
