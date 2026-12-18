import { ReactNode, ComponentType, MouseEvent } from 'react';

/**
 * Side navigation item for header with side navigation component
 */
export interface HeaderSideNavItem {
  id: string;
  icon: string;
  label: string;
  href?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  renderIcon?: ComponentType<any>;
}

/**
 * Breadcrumb item for header with side navigation component
 */
export interface HeaderBreadcrumbItem {
  id: string;
  label: string;
  href?: string;
  isCurrentPage?: boolean;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
}

/**
 * Global action item for header with side navigation component
 */
export interface HeaderGlobalAction {
  id: string;
  label: string;
  renderIcon: ReactNode;
  onClick: () => void;
}

/**
 * Props for the Header component
 */
export interface HeaderProps {
  brandName?: string;
  brandPrefix?: string;
  brandHref?: string;
  breadcrumbItems?: HeaderBreadcrumbItem[];
  globalActions?: HeaderGlobalAction[];
  globalFeatures?: ReactNode[];
  sideNavItems?: HeaderSideNavItem[];
  activeSideNavItemId?: string | null;
  onSideNavItemClick?: (itemId: string) => void;
  isRail?: boolean;
  /** Accessible name of the side navigation landmark (translated by the app). Defaults to `SIDE_NAVIGATION`. */
  sideNavAriaLabel?: string;
  ariaLabel?: string;
  extraContent?: ReactNode;
  userMenu?: ReactNode;
}
