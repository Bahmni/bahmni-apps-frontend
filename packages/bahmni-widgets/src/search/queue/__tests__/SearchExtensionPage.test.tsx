import { BAHMNI_HOME_PATH } from '@bahmni/services';
import { render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { useUserPrivilege } from '../../../userPrivileges/useUserPrivilege';
import SearchExtensionPage, {
  type SearchExtensionHandlerProps,
} from '../SearchExtensionPage';
import {
  mockOrderedSearchExtensions,
  mockOtherExtension,
  mockPrivilegedSearchExtension,
  mockSearchExtension,
} from './__mocks__/queueMocks';

expect.extend(toHaveNoViolations);

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('../../../userPrivileges/useUserPrivilege');
jest.mock('../../../userGlobalAction', () => ({
  UserGlobalAction: () => <div data-testid="user-global-action-test-id" />,
}));

const mockUseUserPrivilege = useUserPrivilege as jest.MockedFunction<
  typeof useUserPrivilege
>;

const Handler = ({ extensions, tabListLabel }: SearchExtensionHandlerProps) => (
  <div
    data-testid="mock-search-handler-test-id"
    data-extension-ids={extensions.map((e) => e.id).join(',')}
    data-tab-list-label={tabListLabel}
  >
    Search tabs
  </div>
);
const handlers = { 'org.bahmni.example.v2.search': Handler };

const breadcrumbItems = [
  { id: 'home', label: 'HOME_LABEL', href: BAHMNI_HOME_PATH },
  { id: 'current', label: 'CURRENT_LABEL', isCurrentPage: true },
];

const privilegesOf = (...names: string[]) => ({
  userPrivileges: names.map((name, i) => ({ uuid: `priv-${i}`, name })),
  isLoading: false,
  error: null,
  setUserPrivileges: jest.fn(),
  setIsLoading: jest.fn(),
  setError: jest.fn(),
});

const renderPage = (
  props: Partial<React.ComponentProps<typeof SearchExtensionPage>> = {},
) =>
  render(
    <SearchExtensionPage
      id="example-page"
      extensions={[]}
      handlers={handlers}
      breadcrumbItems={breadcrumbItems}
      {...props}
    />,
  );

describe('SearchExtensionPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseUserPrivilege.mockReturnValue(privilegesOf('app:example'));
  });

  it('shows the user menu at the top right of the header', () => {
    renderPage();
    expect(screen.getByTestId('header-global-bar')).toContainElement(
      screen.getByTestId('user-global-action-test-id'),
    );
  });

  it('renders the breadcrumbs', () => {
    renderPage();
    expect(screen.getByRole('link', { name: /HOME_LABEL/i })).toHaveAttribute(
      'href',
      BAHMNI_HOME_PATH,
    );
    expect(screen.getByText('CURRENT_LABEL')).toBeInTheDocument();
  });

  it('shows a given header instead of the default one', () => {
    renderPage({ header: <div data-testid="custom-header-test-id" /> });
    expect(screen.getByTestId('custom-header-test-id')).toBeInTheDocument();
    expect(
      screen.queryByTestId('user-global-action-test-id'),
    ).not.toBeInTheDocument();
  });

  it('builds the page container from the given id and label', () => {
    renderPage({ ariaLabel: 'Example Page' });
    const page = screen.getByTestId('example-page-test-id');
    expect(page).toHaveAttribute('id', 'example-page');
    expect(page).toHaveAttribute('aria-label', 'Example Page');
  });

  it('renders the handler of a configured extension point', () => {
    renderPage({ extensions: [mockSearchExtension] });
    expect(
      screen.getByTestId('org.bahmni.example.v2.search-test-id'),
    ).toBeInTheDocument();
  });

  it('passes the tab list label on to the handler', () => {
    renderPage({ extensions: [mockSearchExtension], tabListLabel: 'Lists' });
    expect(screen.getByTestId('mock-search-handler-test-id')).toHaveAttribute(
      'data-tab-list-label',
      'Lists',
    );
  });

  it('shows an extension whose required privilege the user holds', () => {
    mockUseUserPrivilege.mockReturnValue(privilegesOf('app:example'));
    renderPage({ extensions: [mockPrivilegedSearchExtension] });
    expect(screen.getByTestId('mock-search-handler-test-id')).toHaveAttribute(
      'data-extension-ids',
      'ext-2',
    );
  });

  it.each([
    {
      description: 'there are no extensions',
      extensions: [],
      privileges: ['app:example'],
    },
    {
      description: 'the user lacks the required privilege',
      extensions: [mockPrivilegedSearchExtension],
      privileges: ['app:admin'],
    },
    {
      description: 'the extension point has no handler',
      extensions: [mockOtherExtension],
      privileges: ['app:example'],
    },
    {
      description: 'the extension has no search handler',
      extensions: [{ ...mockSearchExtension, extensionParams: undefined }],
      privileges: ['app:example'],
    },
  ])(
    'shows the no extensions message when $description',
    ({ extensions, privileges }) => {
      mockUseUserPrivilege.mockReturnValue(privilegesOf(...privileges));
      renderPage({ extensions });
      expect(
        screen.getByTestId('no-extensions-configured-test-id'),
      ).toHaveTextContent('NO_EXTENSIONS_CONFIGURED');
    },
  );

  describe('order of the extensions', () => {
    const idsGiven = () =>
      screen
        .getByTestId('mock-search-handler-test-id')
        .getAttribute('data-extension-ids');

    it('sorts them by order, unordered ones last, when asked to', () => {
      renderPage({
        extensions: mockOrderedSearchExtensions,
        sortByOrder: true,
      });
      expect(idsGiven()).toBe(
        'ext-order-1,ext-order-2,ext-order-3,ext-no-order',
      );
    });

    it('keeps the order of the config by default', () => {
      renderPage({ extensions: mockOrderedSearchExtensions });
      expect(idsGiven()).toBe(
        'ext-order-3,ext-no-order,ext-order-1,ext-order-2',
      );
    });
  });

  describe('Accessibility', () => {
    it('has no accessibility violations', async () => {
      const { container } = renderPage({ extensions: [mockSearchExtension] });
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe('Snapshot', () => {
    it('matches snapshot with no extensions', () => {
      const { container } = renderPage({ ariaLabel: 'Example Page' });
      expect(container.firstChild).toMatchSnapshot();
    });
  });
});
