import { useQuery } from '@tanstack/react-query';
import { InpatientDataError } from '../domain/errors';
import { inpatientKeys } from '../services/queryKeys';
import { getVisitLocation } from '../services/visit';
import { readLoginLocationUuid } from './loginLocation';

/**
 * The visit location of the login location. The cookie is read in the hook body (a key cannot be built inside
 * `queryFn`); without it the query fails at once with the derived `locationMissing` error and no request is made
 * (FR-DATA-018, DEF-DATA-08). The location is fixed for the session, so it is never refetched.
 */
export const useVisitLocation = () => {
  const loginLocationUuid = readLoginLocationUuid();
  return useQuery({
    queryKey: loginLocationUuid
      ? inpatientKeys.visitLocation(loginLocationUuid)
      : inpatientKeys.invalid('visitLocation'),
    queryFn: () =>
      loginLocationUuid
        ? getVisitLocation(loginLocationUuid)
        : Promise.reject(new InpatientDataError('locationMissing')),
    staleTime: Infinity,
    ...(!loginLocationUuid && { retry: false }),
  });
};
