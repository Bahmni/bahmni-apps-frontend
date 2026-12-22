import { getServerTimeZoneMismatch } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';

/**
 * Compares the server's UTC offset with the browser's. Resolves to null when
 * there is nothing reliable to warn about; the lookup never rejects.
 */
export const useServerTimeZoneMismatch = () =>
  useQuery({
    queryKey: ['login', 'serverTimeZone'],
    queryFn: () => getServerTimeZoneMismatch(),
    // The clock is only worth checking against the current moment.
    gcTime: 0,
  });
