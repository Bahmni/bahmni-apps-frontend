import { BAHMNI_HOME_PATH, type Extension } from '@bahmni/services';
import {
  SearchExtensionPage,
  SearchExtensionTabs,
  type SearchExtensionPageProps,
} from '@bahmni/widgets';
import { render } from '@testing-library/react';
import { useClinicalConfig } from '../../../providers/clinicalConfig';
import ClinicalList from '../index';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  SearchExtensionPage: jest.fn(() => null),
}));

jest.mock('../../../providers/clinicalConfig');

const mockUseClinicalConfig = useClinicalConfig as jest.MockedFunction<
  typeof useClinicalConfig
>;
const mockSearchExtensionPage = SearchExtensionPage as unknown as jest.Mock;

const clinicalExtensions: Extension[] = [
  {
    id: 'my-patients',
    extensionPointId: 'org.bahmni.clinical.v2.search',
    translationKey: 'MY_PATIENTS_LABEL',
    extensionParams: { searchHandler: 'apiList' },
  },
];

const renderedProps = (): SearchExtensionPageProps => {
  render(<ClinicalList />);
  return mockSearchExtensionPage.mock.calls[0][0];
};

describe('ClinicalList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseClinicalConfig.mockReturnValue({
      clinicalConfig: { extensions: clinicalExtensions } as any,
      isLoading: false,
      error: null,
    });
  });

  it('lists the extensions from the clinical config', () => {
    expect(renderedProps().extensions).toBe(clinicalExtensions);
  });

  it('lists no extensions while the clinical config is missing', () => {
    mockUseClinicalConfig.mockReturnValue({
      clinicalConfig: undefined,
      isLoading: true,
      error: null,
    });
    expect(renderedProps().extensions).toEqual([]);
  });

  it('shows the search extensions of the clinical point as tabs', () => {
    expect(renderedProps().handlers).toEqual({
      'org.bahmni.clinical.v2.search': SearchExtensionTabs,
    });
  });

  it('links the home breadcrumb and marks clinical as the current page', () => {
    expect(renderedProps().breadcrumbItems).toEqual([
      { id: 'home', label: 'HOME_LABEL', href: BAHMNI_HOME_PATH },
      { id: 'clinical', label: 'CLINICAL_LABEL', isCurrentPage: true },
    ]);
  });

  it('labels the page and its tab list, and orders the tabs by the config order', () => {
    const props = renderedProps();
    expect(props.id).toBe('clinical-list-page');
    expect(props.ariaLabel).toBe('Clinical List Page');
    expect(props.tabListLabel).toBe('Search Extensions');
    expect(props.sortByOrder).toBe(true);
  });
});
