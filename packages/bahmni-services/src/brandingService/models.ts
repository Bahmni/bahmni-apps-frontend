export interface LoginBranding {
  logo?: string;
  bottomLogos: string[];
  showHeaderText: boolean;
  showTitleText: boolean;
  /** The Help Guide link, from `helpLink.url` (the legacy key). */
  helpLinkUrl?: string;
  /** Where to reach an administrator, from `adminLink.url`. */
  adminLinkUrl?: string;
}
