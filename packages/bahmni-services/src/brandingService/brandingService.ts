import { get } from '../api';
import { WHITE_LABEL_URL } from './constants';
import { LoginBranding } from './models';

// A fresh object per call, so a caller mutating bottomLogos cannot change what
// the next call returns.
const getDefaultBranding = (): LoginBranding => ({
  logo: undefined,
  bottomLogos: [],
  showHeaderText: false,
  showTitleText: false,
  helpLinkUrl: undefined,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toNonEmptyString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined;

/**
 * Reads the login page branding from the v2 whiteLabel.json, which keeps the
 * legacy shape: `loginPage.{logo,bottomLogos,showHeaderText,showTitleText}`
 * and `helpLink.url`.
 *
 * Branding is cosmetic, so this never rejects: a missing file (404), a network
 * error, a body that is not a JSON object (a proxy may answer a missing file
 * with an HTML page) or a partial config all resolve to the unbranded defaults
 * for whatever could not be read. The request opts out of the 401 redirect
 * because it runs on the login page itself.
 */
export const getLoginBranding = async (): Promise<LoginBranding> => {
  let config: unknown;
  try {
    config = await get<unknown>(WHITE_LABEL_URL, { skipAuthRedirect: true });
  } catch {
    return getDefaultBranding();
  }
  if (!isRecord(config)) {
    return getDefaultBranding();
  }

  const loginPage = isRecord(config.loginPage) ? config.loginPage : {};
  const helpLink = isRecord(config.helpLink) ? config.helpLink : {};

  return {
    logo: toNonEmptyString(loginPage.logo),
    bottomLogos: Array.isArray(loginPage.bottomLogos)
      ? loginPage.bottomLogos.filter(
          (logo): logo is string => toNonEmptyString(logo) !== undefined,
        )
      : [],
    showHeaderText: loginPage.showHeaderText === true,
    showTitleText: loginPage.showTitleText === true,
    helpLinkUrl: toNonEmptyString(helpLink.url),
  };
};
