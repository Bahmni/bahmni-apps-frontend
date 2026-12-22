import { getLoginBranding } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';

/**
 * The login page branding from the v2 whiteLabel.json. The lookup never
 * rejects: missing or broken config resolves to empty defaults.
 */
export const useLoginBranding = () =>
  useQuery({
    queryKey: ['login', 'branding'],
    queryFn: getLoginBranding,
  });
