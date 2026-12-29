import { getUserLoginLocation } from '@bahmni/services';

/** The login location uuid from the session cookie, or `undefined` when the cookie is absent or invalid. */
export const readLoginLocationUuid = (): string | undefined => {
  try {
    return getUserLoginLocation().uuid;
  } catch {
    return undefined;
  }
};
