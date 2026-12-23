import { getCurrentUser } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';

export interface CurrentUserName {
  /** For the location page's "Welcome <name>" greeting. */
  displayName: string;
  /** The login username, for audit trails (never the display name — more PII, and not the convention the audit log uses elsewhere). */
  username: string;
}

/**
 * The signed-in user's display name and username. The lookup never rejects: a
 * failure resolves to empty strings rather than blocking the page.
 */
export const useCurrentUserName = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ['location', 'currentUserName'],
    enabled: options?.enabled,
    queryFn: async (): Promise<CurrentUserName> => {
      try {
        const user = await getCurrentUser();
        return {
          displayName:
            user?.person?.display ?? user?.display ?? user?.username ?? '',
          username: user?.username ?? '',
        };
      } catch {
        return { displayName: '', username: '' };
      }
    },
  });
