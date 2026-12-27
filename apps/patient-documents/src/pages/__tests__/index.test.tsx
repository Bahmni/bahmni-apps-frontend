import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter } from 'react-router';
import { BAHMNI_PATIENT_DOCUMENTS_QUEUE_PATH } from '../../constants/app';
import { IndexPage } from '../Index';

const mockHeaderProps = jest.fn();
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  PatientDetails: () => <div data-testid="patient-details-mock" />,
  usePatientUUID: jest.fn(() => 'patient-uuid'),
  useNotification: () => ({ addNotification: jest.fn() }),
  useActivePractitioner: () => ({ practitioner: undefined }),
  getDefaultDocumentType: () => null,
  revokeDocumentPreview: jest.fn(),
  DocumentUpload: () => <div data-testid="document-upload-mock" />,
  ConfirmationModal: () => null,
}));

jest.mock('@bahmni/design-system', () => ({
  ...jest.requireActual('@bahmni/design-system'),
  Header: (props: any) => {
    mockHeaderProps(props);
    return <div data-testid="header-mock" />;
  },
  Modal: ({ open, modalHeading, children }: any) =>
    open ? (
      <div data-testid="add-visit-modal">
        <h2>{modalHeading}</h2>
        {children}
      </div>
    ) : null,
  Dropdown: () => <div data-testid="visit-type-dropdown" />,
  DatePicker: ({ children }: any) => <div>{children}</div>,
  DatePickerInput: (props: any) => (
    <input data-testid={props['data-testid']} readOnly />
  ),
}));

jest.mock('../../components/DocumentsSection', () => ({
  DocumentsSection: () => <div data-testid="documents-section-mock" />,
}));

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getFormattedPatientById: jest
    .fn()
    .mockResolvedValue({ fullName: 'Naman Shukla' }),
  getEncounterTypeByName: jest
    .fn()
    .mockResolvedValue({ uuid: 'enc-type', name: 'Patient Document' }),
  getVisitTypes: jest.fn().mockResolvedValue({ visitTypes: {} }),
  getVisits: jest.fn().mockResolvedValue([]),
}));

const renderPage = (initialEntry = '/patient-uuid') => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <IndexPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('IndexPage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders the patient banner', () => {
    renderPage();
    expect(screen.getByTestId('patient-details-mock')).toBeInTheDocument();
  });

  it('has no accessibility violations', async () => {
    const { container } = renderPage();
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('opens the Add Visit panel from the banner', async () => {
    renderPage('/patient-uuid?encounterType=Patient%20Document');

    const addVisit = await screen.findByTestId('add-visit');
    fireEvent.click(addVisit);

    expect(await screen.findByTestId('add-visit-modal')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Add Visit' }),
    ).toBeInTheDocument();
  });

  it('links the search breadcrumb back to the patient documents queue', async () => {
    renderPage(
      '/patient-uuid?encounterType=Patient%20Document&topLevelConcept=Patient%20Document&defaultOption=Patient%20File',
    );

    await expect(
      screen.findByTestId('header-mock'),
    ).resolves.toBeInTheDocument();

    const headerProps = mockHeaderProps.mock.calls[0][0];
    const searchBreadcrumb = headerProps.breadcrumbItems?.find(
      (item: any) => item.id === 'search',
    );
    expect(searchBreadcrumb?.href).toBe(BAHMNI_PATIENT_DOCUMENTS_QUEUE_PATH);
  });
});
