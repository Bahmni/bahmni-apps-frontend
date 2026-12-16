import { getAvailableLocales } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';

/**
 * The languages the login page offers. The lookup never rejects: missing or
 * broken locale config resolves to English only.
 */
export const useAvailableLocales = () =>
  useQuery({
    queryKey: ['login', 'locales'],
    queryFn: getAvailableLocales,
  });
