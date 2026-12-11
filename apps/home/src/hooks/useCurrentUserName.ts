import { getCurrentUser } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';

/**
 * The signed-in user's display name for the location page's "Welcome <name>"
 * greeting, falling back to their username. The lookup never rejects: a
 * failure resolves to an empty name rather than blocking the page.
 */
export const useCurrentUserName = () =>
  useQuery({
    queryKey: ['location', 'currentUserName'],
    queryFn: async (): Promise<string> => {
      try {
        const user = await getCurrentUser();
        return user?.person?.display ?? user?.display ?? user?.username ?? '';
      } catch {
        return '';
      }
    },
  });
