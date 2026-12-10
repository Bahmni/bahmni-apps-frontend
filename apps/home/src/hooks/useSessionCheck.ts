import { isSessionAuthenticated } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';

/**
 * Whether the browser already holds an authenticated OpenMRS session, so the
 * login page can skip itself. The lookup never rejects: a failed check counts
 * as "not logged in".
 */
export const useSessionCheck = () =>
  useQuery({
    queryKey: ['login', 'session'],
    queryFn: isSessionAuthenticated,
    // A cached "authenticated" answer must never outlive the page: after a
    // logout it would redirect the user straight back off the login page.
    gcTime: 0,
  });
