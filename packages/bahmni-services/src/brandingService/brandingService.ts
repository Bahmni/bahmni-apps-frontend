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
  adminLinkUrl: undefined,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toNonEmptyString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined;

const WEB_PROTOCOLS = ['http:', 'https:'];
// The help and admin links may also point at a person rather than a page.
const HELP_LINK_PROTOCOLS = [...WEB_PROTOCOLS, 'mailto:', 'tel:'];

// Resolving against a throwaway base gives relative and protocol-relative
// values the base's https: protocol, while an explicit scheme such as
// javascript:, data: or vbscript: keeps its own and is rejected. The parser
// also strips leading whitespace and control characters, so those cannot be
// used to slip a scheme past the check.
const URL_BASE = 'https://branding.invalid';

// The config is admin-edited, but it ends up in an href and an img src, so only
// values with an expected protocol are used.
const toSafeUrl = (
  value: unknown,
  allowedProtocols: string[] = WEB_PROTOCOLS,
): string | undefined => {
  const url = toNonEmptyString(value);
  if (url === undefined) {
    return undefined;
  }
  try {
    return allowedProtocols.includes(new URL(url, URL_BASE).protocol)
      ? url
      : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Reads the login page branding from the v2 whiteLabel.json, which keeps the
 * legacy shape (`loginPage.{logo,bottomLogos,showHeaderText,showTitleText}` and
 * `helpLink.url`, the Help Guide) and adds `adminLink.url`. Logo values are only
 * used when they are relative or http(s) URLs; the two links may also be
 * mailto: or tel:.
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
  const adminLink = isRecord(config.adminLink) ? config.adminLink : {};

  return {
    logo: toSafeUrl(loginPage.logo),
    bottomLogos: Array.isArray(loginPage.bottomLogos)
      ? loginPage.bottomLogos.filter(
          (logo): logo is string => toSafeUrl(logo) !== undefined,
        )
      : [],
    showHeaderText: loginPage.showHeaderText === true,
    showTitleText: loginPage.showTitleText === true,
    helpLinkUrl: toSafeUrl(helpLink.url, HELP_LINK_PROTOCOLS),
    adminLinkUrl: toSafeUrl(adminLink.url, HELP_LINK_PROTOCOLS),
  };
};
