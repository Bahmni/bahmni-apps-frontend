import { getBedById } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { OCCUPANCY_POLLING_OPTIONS } from '../constants/data';
import { inpatientKeys } from '../constants/queryKeys';
import { parseBedId } from '../domain/bedId';
import { InpatientDataError } from '../domain/errors';
import { toBedDetails } from '../domain/mappers/bedMapper';
import type { BedDetails } from '../types/bed';

/**
 * One bed by the raw id of a route. No id yet: the query stays idle. An id the server cannot parse never reaches
 * it: the query fails at once with the derived `invalidInput` error and no request is made (FR-DATA-010/011,
 * DEF-DATA-03).
 */
export const useBedDetails = (rawBedId: string | undefined) => {
  const bedId = parseBedId(rawBedId);
  return useQuery({
    queryKey:
      bedId === null ? inpatientKeys.invalid('bed') : inpatientKeys.bed(bedId),
    queryFn: (): Promise<BedDetails> =>
      bedId === null
        ? Promise.reject(new InpatientDataError('invalidInput'))
        : getBedById(bedId).then(toBedDetails),
    enabled: rawBedId !== undefined,
    ...(bedId === null
      ? { retry: false, staleTime: Infinity }
      : OCCUPANCY_POLLING_OPTIONS),
  });
};
