import { BAHMNI_HOME_PATH, type Extension } from '@bahmni/services';
import {
  SearchExtensionPage,
  SearchExtensionTabs,
  type SearchExtensionPageProps,
} from '@bahmni/widgets';
import { fireEvent, render, screen } from '@testing-library/react';
import { useRegistrationConfig } from '../../../providers/registrationConfig';
import RegistrationList from '../index';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  SearchExtensionPage: jest.fn(({ header }) => <div>{header}</div>),
  UserGlobalAction: () => <div data-testid="user-global-action-test-id" />,
}));

jest.mock('../../../providers/registrationConfig');

const mockNavigate = jest.fn();
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
}));

const mockUseRegistrationConfig = useRegistrationConfig as jest.MockedFunction<
  typeof useRegistrationConfig
>;
const mockSearchExtensionPage = SearchExtensionPage as unknown as jest.Mock;

const registrationExtensions: Extension[] = [
  {
    id: 'all-patients',
    extensionPointId: 'org.bahmni.registration.v2.search',
    translationKey: 'ALL_PATIENTS_LABEL',
    extensionParams: { searchHandler: 'defaultSearch' },
  },
];

const renderedProps = (): SearchExtensionPageProps => {
  render(<RegistrationList />);
  return mockSearchExtensionPage.mock.calls[0][0];
};

describe('RegistrationList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseRegistrationConfig.mockReturnValue({
      registrationConfig: { extensions: registrationExtensions } as any,
      isLoading: false,
      error: null,
    });
  });

  it('lists the extensions from the registration config', () => {
    expect(renderedProps().extensions).toBe(registrationExtensions);
  });

  it('lists no extensions while the registration config is missing', () => {
    mockUseRegistrationConfig.mockReturnValue({
      registrationConfig: undefined,
      isLoading: true,
      error: null,
    });
    expect(renderedProps().extensions).toEqual([]);
  });

  it('shows the search extensions of the registration point as tabs', () => {
    expect(renderedProps().handlers).toEqual({
      'org.bahmni.registration.v2.search': SearchExtensionTabs,
    });
  });

  it('labels the page and its tab list and keeps the tabs in config order', () => {
    const props = renderedProps();
    expect(props.id).toBe('registration-list-page');
    expect(props.ariaLabel).toBe('Registration List Page');
    expect(props.tabListLabel).toBe('Search Extensions');
    expect(props.sortByOrder).toBeUndefined();
  });

  it('links the home breadcrumb and marks registration as the current page', () => {
    render(<RegistrationList />);
    expect(screen.getByRole('link', { name: /HOME_LABEL/i })).toHaveAttribute(
      'href',
      BAHMNI_HOME_PATH,
    );
    expect(screen.getByText('REGISTRATION_LABEL')).toBeInTheDocument();
  });

  it('shows the breadcrumbs, the create patient button and the user menu in the header', () => {
    render(<RegistrationList />);
    const header = screen.getByTestId('registration-list-page-header-test-id');
    expect(header).toContainElement(screen.getByTestId('breadcrumb'));
    expect(header).toContainElement(
      screen.getByTestId('create-new-patient-button'),
    );
    expect(header).toContainElement(
      screen.getByTestId('user-global-action-test-id'),
    );
  });

  it('opens the new patient page from the create patient button', () => {
    render(<RegistrationList />);
    fireEvent.click(screen.getByTestId('create-new-patient-button'));
    expect(mockNavigate).toHaveBeenCalledWith('/registration/patient/new');
  });
});
