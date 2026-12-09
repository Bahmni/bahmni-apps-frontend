import {
  getAvailableLocations,
  getCurrentUser,
  getProviderLoginLocations,
  type UserLocation,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';

const sortByDisplay = (locations: UserLocation[]): UserLocation[] =>
  [...locations].sort((a, b) =>
    (a.display ?? a.name).localeCompare(b.display ?? b.name),
  );

/**
 * The "Login Location"-tagged locations available to the signed-in user,
 * sorted alphabetically by display name. Narrowed to the provider's own
 * "Login Locations" attribute when they have any assigned (legacy parity); a
 * failed provider lookup falls back to the full list rather than blocking
 * location selection.
 */
export const useLoginLocations = () =>
  useQuery({
    queryKey: ['location', 'loginLocations'],
    queryFn: async (): Promise<UserLocation[]> => {
      const [allLocations, user] = await Promise.all([
        getAvailableLocations(),
        getCurrentUser(),
      ]);

      if (!user?.uuid) {
        return sortByDisplay(allLocations);
      }

      try {
        const providerLocations = await getProviderLoginLocations(user.uuid);
        if (providerLocations.length === 0) {
          return sortByDisplay(allLocations);
        }
        const assignedUuids = new Set(
          providerLocations.map((location) => location.uuid),
        );
        return sortByDisplay(
          allLocations.filter((location) => assignedUuids.has(location.uuid)),
        );
      } catch {
        // A failed provider lookup must not block location selection.
        return sortByDisplay(allLocations);
      }
    },
  });
