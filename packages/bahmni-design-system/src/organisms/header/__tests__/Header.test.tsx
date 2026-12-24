import { render, screen, fireEvent } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import React from 'react';
import { Header } from '../Header';
import {
  HeaderProps,
  HeaderSideNavItem,
  HeaderBreadcrumbItem,
  HeaderGlobalAction,
} from '../models';
import '@testing-library/jest-dom';

expect.extend(toHaveNoViolations);

// Mock window.matchMedia for Carbon components
Object.defineProperty(global, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // deprecated
    removeListener: jest.fn(), // deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

// Mock useHeaderSideNav hook
const mockHandleSideNavItemClick = jest.fn();
let mockIsSideNavExpanded = false;

const resetSideNavMock = (expanded = false) => {
  mockIsSideNavExpanded = expanded;
  mockHandleSideNavItemClick.mockClear();
};

jest.mock('../useHeaderSideNav', () => ({
  useHeaderSideNav: (onItemClick: (itemId: string) => void) => ({
    isSideNavExpanded: mockIsSideNavExpanded,
    handleSideNavItemClick: (e: React.MouseEvent, itemId: string) => {
      e.preventDefault();
      mockHandleSideNavItemClick(e, itemId);
      onItemClick(itemId);
    },
  }),
}));

// Mock isMobile utility
const mockIsMobile = jest.fn(() => false);
jest.mock('../utils', () => ({
  isMobile: () => mockIsMobile(),
}));

// Mock Icon component to isolate Header testing
jest.mock('../../../molecules/icon', () => ({
  Icon: ({ name, id, size }: { name: string; id: string; size: string }) => (
    <div data-testid={id} data-icon-name={name} data-size={size} />
  ),
  ICON_SIZE: { LG: 'lg' },
}));

describe('Header', () => {
  // Test data
  const mockSideNavItems: HeaderSideNavItem[] = [
    {
      id: 'dashboard',
      icon: 'fa-dashboard',
      label: 'Dashboard',
      href: '/dashboard',
    },
    {
      id: 'patients',
      icon: 'fa-user',
      label: 'Patients',
    },
  ];

  const mockBreadcrumbItems: HeaderBreadcrumbItem[] = [
    {
      id: 'home',
      label: 'Home',
      href: '/home',
    },
    {
      id: 'current',
      label: 'Current Page',
      isCurrentPage: true,
    },
  ];

  const mockGlobalActions: HeaderGlobalAction[] = [
    {
      id: 'search',
      label: 'Search',
      renderIcon: <div data-testid="search-icon">Search Icon</div>,
      onClick: jest.fn(),
    },
    {
      id: 'notifications',
      label: 'Notifications',
      renderIcon: <div data-testid="notification-icon">Notification Icon</div>,
      onClick: jest.fn(),
    },
  ];

  const mockOnSideNavItemClick = jest.fn();

  const defaultProps: HeaderProps = {
    breadcrumbItems: mockBreadcrumbItems,
    globalActions: mockGlobalActions,
    sideNavItems: mockSideNavItems,
    activeSideNavItemId: 'dashboard',
    onSideNavItemClick: mockOnSideNavItemClick,
    ariaLabel: 'Bahmni Clinical',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsMobile.mockReturnValue(false);
    resetSideNavMock(false);
  });

  describe('Rendering', () => {
    it('renders with just breadcrumbs', () => {
      const minimalProps: HeaderProps = {
        breadcrumbItems: mockBreadcrumbItems,
      };

      render(<Header {...minimalProps} />);

      expect(screen.getByTestId('header')).toBeInTheDocument();
      expect(screen.getByText('Home')).toBeInTheDocument();
      expect(screen.getByText('Current Page')).toBeInTheDocument();
    });

    it('renders all sections when fully configured', () => {
      render(<Header {...defaultProps} />);

      expect(screen.getByTestId('header')).toBeInTheDocument();
      expect(screen.getByTestId('breadcrumb')).toBeInTheDocument();
      expect(screen.getByTestId('header-global-bar')).toBeInTheDocument();
      expect(screen.getByTestId('side-nav')).toBeInTheDocument();
    });

    it('uses correct aria-label on header', () => {
      render(<Header {...defaultProps} />);

      expect(screen.getByTestId('header')).toHaveAttribute(
        'aria-label',
        'Bahmni Clinical',
      );
    });

    it('renders extraContent when provided', () => {
      render(
        <Header extraContent={<div data-testid="extra-content">Extra</div>} />,
      );

      expect(screen.getByTestId('extra-content')).toBeInTheDocument();
    });

    it('renders extraContent alongside other sections', () => {
      render(
        <Header
          {...defaultProps}
          extraContent={<div data-testid="extra-content">Extra</div>}
        />,
      );

      expect(screen.getByTestId('extra-content')).toBeInTheDocument();
      expect(screen.getByTestId('breadcrumb')).toBeInTheDocument();
      expect(screen.getByTestId('header-global-bar')).toBeInTheDocument();
      expect(screen.getByTestId('side-nav')).toBeInTheDocument();
    });

    it('uses default aria-label when not provided', () => {
      const propsWithoutAriaLabel = { ...defaultProps };
      delete propsWithoutAriaLabel.ariaLabel;

      render(<Header {...propsWithoutAriaLabel} />);

      expect(screen.getByTestId('header')).toHaveAttribute(
        'aria-label',
        'Header',
      );
    });
  });

  describe('Breadcrumbs', () => {
    it('does not render breadcrumbs when array is empty', () => {
      render(<Header {...defaultProps} breadcrumbItems={[]} />);

      expect(screen.queryByTestId('breadcrumb')).not.toBeInTheDocument();
    });

    it('calls the breadcrumb onClick handler and lets it cancel navigation', () => {
      const onClick = jest.fn((event: React.MouseEvent<HTMLElement>) =>
        event.preventDefault(),
      );
      render(
        <Header
          breadcrumbItems={[
            { id: 'home', label: 'Home', href: '/home', onClick },
            { id: 'current', label: 'Current Page', isCurrentPage: true },
          ]}
        />,
      );

      const clickEvent = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      });
      screen.getByRole('link', { name: 'Home' }).dispatchEvent(clickEvent);

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(clickEvent.defaultPrevented).toBe(true);
    });

    it('does not render breadcrumbs when not provided', () => {
      const propsWithoutBreadcrumbs = { ...defaultProps };
      delete propsWithoutBreadcrumbs.breadcrumbItems;

      render(<Header {...propsWithoutBreadcrumbs} />);

      expect(screen.queryByTestId('breadcrumb')).not.toBeInTheDocument();
    });
  });

  describe('Global Actions', () => {
    it('renders global actions with correct content', () => {
      render(<Header {...defaultProps} />);

      expect(screen.getByTestId('global-action-search')).toBeInTheDocument();
      expect(
        screen.getByTestId('global-action-notifications'),
      ).toBeInTheDocument();
      expect(screen.getByTestId('search-icon')).toBeInTheDocument();
      expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
    });

    it('handles global action clicks', () => {
      render(<Header {...defaultProps} />);

      fireEvent.click(screen.getByTestId('global-action-search'));
      expect(mockGlobalActions[0].onClick).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByTestId('global-action-notifications'));
      expect(mockGlobalActions[1].onClick).toHaveBeenCalledTimes(1);
    });

    it('does not render global bar when globalActions is empty and no userMenu', () => {
      render(<Header {...defaultProps} globalActions={[]} />);

      expect(screen.queryByTestId('header-global-bar')).not.toBeInTheDocument();
    });

    it('does not render global bar when neither globalActions nor userMenu provided', () => {
      const propsWithoutGlobalActions = { ...defaultProps };
      delete propsWithoutGlobalActions.globalActions;

      render(<Header {...propsWithoutGlobalActions} />);

      expect(screen.queryByTestId('header-global-bar')).not.toBeInTheDocument();
    });

    it('renders userMenu directly in the global bar (no HeaderGlobalAction wrapper)', () => {
      render(
        <Header
          {...defaultProps}
          globalActions={[]}
          userMenu={<div data-testid="user-menu">User Menu</div>}
        />,
      );

      expect(screen.getByTestId('header-global-bar')).toBeInTheDocument();
      expect(screen.getByTestId('user-menu')).toBeInTheDocument();
      // userMenu is not wrapped in a global-action tooltip button
      expect(
        screen.queryByTestId('global-action-user'),
      ).not.toBeInTheDocument();
    });

    it('renders userMenu alongside globalActions', () => {
      render(
        <Header
          {...defaultProps}
          userMenu={<div data-testid="user-menu">User Menu</div>}
        />,
      );

      expect(screen.getByTestId('header-global-bar')).toBeInTheDocument();
      expect(screen.getByTestId('global-action-search')).toBeInTheDocument();
      expect(screen.getByTestId('user-menu')).toBeInTheDocument();
    });

    it('renders globalFeatures in the global bar', () => {
      render(
        <Header
          {...defaultProps}
          globalActions={[]}
          globalFeatures={[
            <div key="loc" data-testid="location-selector">
              Loc
            </div>,
          ]}
        />,
      );

      expect(screen.getByTestId('header-global-bar')).toBeInTheDocument();
      expect(screen.getByTestId('location-selector')).toBeInTheDocument();
    });

    it('renders the global bar when only globalFeatures are provided', () => {
      render(
        <Header
          globalFeatures={[
            <div key="loc" data-testid="location-selector">
              Loc
            </div>,
          ]}
        />,
      );

      expect(screen.getByTestId('header-global-bar')).toBeInTheDocument();
      expect(screen.getByTestId('location-selector')).toBeInTheDocument();
    });
  });

  describe('Brand', () => {
    it('renders brand name and prefix as a HeaderName link', () => {
      render(<Header brandName="Bahmni" brandPrefix="Home" brandHref="/" />);

      const name = screen.getByTestId('header-name');
      expect(name).toBeInTheDocument();
      expect(name).toHaveAttribute('href', '/');
      expect(screen.getByText('Bahmni')).toBeInTheDocument();
      expect(screen.getByText('Home')).toBeInTheDocument();
    });

    it('renders brand with only a prefix', () => {
      render(<Header brandPrefix="Home" />);

      expect(screen.getByTestId('header-name')).toBeInTheDocument();
      expect(screen.getByText('Home')).toBeInTheDocument();
    });

    it('does not render brand when neither name nor prefix provided', () => {
      render(<Header {...defaultProps} />);

      expect(screen.queryByTestId('header-name')).not.toBeInTheDocument();
    });
  });

  describe('Side Navigation', () => {
    it('renders side nav items with correct content and icons', () => {
      render(<Header {...defaultProps} />);

      expect(screen.getByTestId('sidenav-item-dashboard')).toBeInTheDocument();
      expect(screen.getByTestId('sidenav-item-patients')).toBeInTheDocument();

      expect(screen.getByTestId('sidebar-icon-dashboard')).toBeInTheDocument();
      expect(screen.getByTestId('sidebar-icon-patients')).toBeInTheDocument();
    });

    it('handles item clicks correctly', () => {
      render(<Header {...defaultProps} />);

      fireEvent.click(screen.getByTestId('sidenav-item-patients'));

      expect(mockHandleSideNavItemClick).toHaveBeenCalledWith(
        expect.any(Object),
        'patients',
      );
      expect(mockOnSideNavItemClick).toHaveBeenCalledWith('patients');
    });

    it('uses href when provided, defaults to # when not', () => {
      render(<Header {...defaultProps} />);

      expect(screen.getByTestId('sidenav-item-dashboard')).toHaveAttribute(
        'href',
        '/dashboard',
      );
      expect(screen.getByTestId('sidenav-item-patients')).toHaveAttribute(
        'href',
        '#',
      );
    });

    it('passes correct props to Icon component', () => {
      render(<Header {...defaultProps} />);

      const dashboardIcon = screen.getByTestId('sidebar-icon-dashboard');
      expect(dashboardIcon).toHaveAttribute('data-icon-name', 'fa-dashboard');
      expect(dashboardIcon).toHaveAttribute('data-size', 'lg');
    });

    it('BM-SHELL-41: side navigation uses the default label when sideNavAriaLabel is omitted', () => {
      render(<Header {...defaultProps} />);

      expect(screen.getByTestId('side-nav')).toHaveAttribute(
        'aria-label',
        'SIDE_NAVIGATION',
      );
    });

    it('BM-SHELL-41: side navigation uses the provided sideNavAriaLabel', () => {
      render(
        <Header {...defaultProps} sideNavAriaLabel="Navegación principal" />,
      );

      expect(screen.getByTestId('side-nav')).toHaveAttribute(
        'aria-label',
        'Navegación principal',
      );
    });
  });

  describe('Props and Data Flow', () => {
    it.each([null, undefined])('handles %s activeSideNavItemId', (value) => {
      render(<Header {...defaultProps} activeSideNavItemId={value} />);

      expect(screen.getByTestId('sidenav-item-dashboard')).not.toHaveAttribute(
        'aria-current',
      );
      expect(screen.getByTestId('sidenav-item-patients')).not.toHaveAttribute(
        'aria-current',
      );
    });

    it('correctly integrates with useHeaderSideNav hook', () => {
      render(<Header {...defaultProps} />);

      expect(mockHandleSideNavItemClick).not.toHaveBeenCalled();

      fireEvent.click(screen.getByTestId('sidenav-item-dashboard'));

      expect(mockHandleSideNavItemClick).toHaveBeenCalledWith(
        expect.any(Object),
        'dashboard',
      );
    });
  });

  describe('Edge Cases', () => {
    it('handles side nav items without icon', () => {
      const itemsWithoutIcon = [
        { id: 'no-icon', label: 'No Icon Item', icon: '' },
      ];

      render(<Header {...defaultProps} sideNavItems={itemsWithoutIcon} />);

      expect(screen.getByTestId('sidenav-item-no-icon')).toBeInTheDocument();
      expect(screen.getByTestId('sidebar-icon-no-icon')).toHaveAttribute(
        'data-icon-name',
        '',
      );
    });

    it('handles long navigation lists', () => {
      const longNavList = Array.from({ length: 10 }, (_, i) => ({
        id: `item-${i}`,
        icon: `icon-${i}`,
        label: `Item ${i}`,
      }));

      render(<Header {...defaultProps} sideNavItems={longNavList} />);

      longNavList.forEach((item) => {
        expect(
          screen.getByTestId(`sidenav-item-${item.id}`),
        ).toBeInTheDocument();
      });
    });

    it('handles breadcrumb items without href', () => {
      const breadcrumbsWithoutHref = [{ id: 'no-href', label: 'No Href Item' }];

      render(
        <Header {...defaultProps} breadcrumbItems={breadcrumbsWithoutHref} />,
      );

      const item = screen.getByText('No Href Item');
      expect(item.closest('li')).toBeInTheDocument();
      expect(item.closest('a')).toBeNull();
    });
  });

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(<Header {...defaultProps} />);
      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it('should have no accessibility violations with brand, globalFeatures and userMenu slots', async () => {
      const { container } = render(
        <Header
          {...defaultProps}
          globalActions={[]}
          brandName="Bahmni"
          brandPrefix="Home"
          brandHref="/"
          globalFeatures={[
            <div key="loc" data-testid="location-selector">
              Location
            </div>,
          ]}
          userMenu={
            <button type="button" aria-label="User menu">
              User
            </button>
          }
        />,
      );
      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });
});
