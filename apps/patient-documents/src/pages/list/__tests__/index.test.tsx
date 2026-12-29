import { BAHMNI_HOME_PATH, type Extension } from '@bahmni/services';
import {
  SearchExtensionPage,
  SearchExtensionTabs,
  type SearchExtensionPageProps,
} from '@bahmni/widgets';
import { render } from '@testing-library/react';
import { usePatientDocumentsConfig } from '../../../providers/patientDocumentsConfig';
import PatientDocumentsQueue from '../index';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  SearchExtensionPage: jest.fn(() => null),
}));

jest.mock('../../../providers/patientDocumentsConfig');

const mockUseConfig = usePatientDocumentsConfig as jest.MockedFunction<
  typeof usePatientDocumentsConfig
>;
const mockSearchExtensionPage = SearchExtensionPage as unknown as jest.Mock;

const configuredExtensions: Extension[] = [
  {
    id: 'active',
    extensionPointId: 'org.bahmni.documentUpload.v2.search',
    translationKey: 'ACTIVE_LABEL',
    extensionParams: { searchHandler: 'apiList' },
  },
];

const renderedProps = (): SearchExtensionPageProps => {
  render(<PatientDocumentsQueue />);
  return mockSearchExtensionPage.mock.calls[0][0];
};

describe('PatientDocumentsQueue', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseConfig.mockReturnValue({
      patientDocumentsConfig: { extensions: configuredExtensions } as any,
      isLoading: false,
      error: null,
    });
  });

  it('lists the extensions from the patient documents config', () => {
    expect(renderedProps().extensions).toBe(configuredExtensions);
  });

  it('lists no extensions while the config has none', () => {
    mockUseConfig.mockReturnValue({
      patientDocumentsConfig: undefined,
      isLoading: true,
      error: null,
    });
    expect(renderedProps().extensions).toEqual([]);
  });

  it('shows the search extensions of the documents upload point as tabs', () => {
    expect(renderedProps().handlers).toEqual({
      'org.bahmni.documentUpload.v2.search': SearchExtensionTabs,
    });
  });

  it('links the home breadcrumb and marks the queue as the current page', () => {
    expect(renderedProps().breadcrumbItems).toEqual([
      {
        id: 'home',
        label: 'PATIENT_DOCUMENTS_BREADCRUMB_HOME',
        href: BAHMNI_HOME_PATH,
      },
      {
        id: 'patient-documents',
        label: 'PATIENT_DOCUMENTS_BREADCRUMB_SEARCH',
        isCurrentPage: true,
      },
    ]);
  });

  it('names the page and the tab list, and orders the tabs by the config order', () => {
    const props = renderedProps();
    expect(props.id).toBe('patient-documents-queue-page');
    expect(props.tabListLabel).toBe('PATIENT_DOCUMENTS_QUEUE_TABS_LABEL');
    expect(props.sortByOrder).toBe(true);
  });
});
