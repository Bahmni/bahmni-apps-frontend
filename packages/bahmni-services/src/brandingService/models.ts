export interface LoginBranding {
  logo?: string;
  /** Page background photo, from `loginPage.backgroundImage`. Absent means a plain background. */
  backgroundImage?: string;
  /** The Help Guide link, from `helpLink.url` (the legacy key). */
  helpLinkUrl?: string;
  /** Where to reach an administrator, from `adminLink.url`. */
  adminLinkUrl?: string;
}
