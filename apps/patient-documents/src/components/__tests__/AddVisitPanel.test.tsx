import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AddVisitPanel } from '../AddVisitPanel';

const mockAddNotification = jest.fn();
const mockCreateVisit = jest.fn();
const mockGetVisits = jest.fn();
const mockGetVisitTypes = jest.fn();
const mockGetDocumentTypes = jest.fn();
const mockSaveVisitDocuments = jest.fn();
const mockRevokePreview = jest.fn();

jest.mock('@bahmni/design-system', () => {
  const ReactMock = jest.requireActual('react');
  return {
    ...jest.requireActual('@bahmni/design-system'),
    Modal: ({
      open,
      modalHeading,
      primaryButtonText,
      secondaryButtonText,
      primaryButtonDisabled,
      onRequestSubmit,
      onSecondarySubmit,
      onRequestClose,
      children,
    }: any) =>
      open ? (
        <div data-testid="add-visit-modal">
          <h2>{modalHeading}</h2>
          <button
            type="button"
            data-testid="modal-close"
            aria-label="Close"
            onClick={onRequestClose}
          />
          <div>{children}</div>
          <button
            type="button"
            data-testid="modal-cancel"
            onClick={onSecondarySubmit}
          >
            {secondaryButtonText}
          </button>
          <button
            type="button"
            data-testid="modal-done"
            disabled={primaryButtonDisabled}
            onClick={onRequestSubmit}
          >
            {primaryButtonText}
          </button>
        </div>
      ) : null,
    Dropdown: ({
      testId,
      id,
      items,
      selectedItem,
      itemToString,
      onChange,
      disabled,
      invalidText,
      label,
    }: any) => (
      <div>
        <select
          aria-label={label}
          data-testid={testId ?? id}
          value={selectedItem?.id ?? ''}
          disabled={disabled}
          onChange={(event) => {
            const item =
              items.find(
                (candidate: any) => candidate.id === event.target.value,
              ) ?? null;
            onChange({ selectedItem: item });
          }}
        >
          <option value="">--</option>
          {items.map((item: any) => (
            <option key={item.id} value={item.id}>
              {itemToString(item)}
            </option>
          ))}
        </select>
        {invalidText && <p role="alert">{invalidText}</p>}
      </div>
    ),
    DatePicker: ({ onChange, children }: any) =>
      ReactMock.cloneElement(children, {
        onChange: (event: { target: { value: string } }) => {
          const value = event.target.value;
          onChange(value ? [new Date(`${value}T00:00:00`)] : []);
        },
      }),
    DatePickerInput: ({ labelText, invalidText, invalid, ...props }: any) => (
      <div>
        <label>
          {labelText}
          <input {...props} type="date" aria-invalid={Boolean(invalid)} />
        </label>
        {invalidText && <p role="alert">{invalidText}</p>}
      </div>
    ),
  };
});

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: () => ({ addNotification: mockAddNotification }),
  useActivePractitioner: () => ({
    practitioner: { uuid: 'practitioner-uuid' },
  }),
  getDefaultDocumentType: () => null,
  revokeDocumentPreview: (...args: unknown[]) => mockRevokePreview(...args),
  DocumentUpload: ({ documents, onDocumentsChange }: any) => (
    <div data-testid="document-upload">
      <span data-testid="staged-count">
        {documents.flatMap((entry: any) => entry.files).length}
      </span>
      <button
        type="button"
        data-testid="stage-file"
        onClick={() =>
          onDocumentsChange([
            {
              id: 'entry-1',
              documentType: null,
              note: '',
              files: [
                {
                  id: 'file-1',
                  file: new File([], 'scan.png'),
                  fileName: 'scan.png',
                  contentType: 'image/png',
                },
              ],
            },
          ])
        }
      />
    </div>
  ),
  ConfirmationModal: ({ open, testId, heading, onConfirm, onCancel }: any) =>
    open ? (
      <div data-testid={testId}>
        <p>{heading}</p>
        <button
          type="button"
          data-testid="discard-confirm"
          onClick={onConfirm}
        />
        <button type="button" data-testid="discard-stay" onClick={onCancel} />
      </div>
    ) : null,
}));

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  createVisitForPatient: (...args: unknown[]) => mockCreateVisit(...args),
  getVisits: (...args: unknown[]) => mockGetVisits(...args),
  getVisitTypes: (...args: unknown[]) => mockGetVisitTypes(...args),
  getDocumentTypes: (...args: unknown[]) => mockGetDocumentTypes(...args),
  getFormattedError: (error: any) => ({
    title: 'Error',
    message: error?.message ?? 'Request failed',
  }),
  formatDateTime: (value: string) => ({ formattedResult: value.slice(0, 10) }),
}));

jest.mock('../../services/visitDocumentSaveService', () => ({
  saveVisitDocuments: (...args: unknown[]) => mockSaveVisitDocuments(...args),
}));

const toInputValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;

const today = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};
const tomorrow = () => {
  const date = today();
  date.setDate(date.getDate() + 1);
  return date;
};

const renderPanel = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onClose = jest.fn();
  const onSaved = jest.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <AddVisitPanel
        open
        patientUuid="patient-1"
        documentEncounterType={{ uuid: 'enc-type', name: 'Patient Document' }}
        onClose={onClose}
        onSaved={onSaved}
      />
    </QueryClientProvider>,
  );
  return { onClose, onSaved };
};

const doneButton = () => screen.getByTestId('modal-done');

const visitTypeSelect = () => screen.getByTestId('add-visit-visit-type');

const waitForEnabled = () =>
  waitFor(() => {
    expect(doneButton()).toBeEnabled();
    expect(
      visitTypeSelect().querySelector('option[value="vt-admission"]'),
    ).not.toBeNull();
  });

const chooseVisitType = () =>
  fireEvent.change(visitTypeSelect(), {
    target: { value: 'vt-admission' },
  });

const setDate = (testId: string, date: Date) =>
  fireEvent.change(screen.getByTestId(testId), {
    target: { value: toInputValue(date) },
  });

describe('AddVisitPanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetVisitTypes.mockResolvedValue({
      visitTypes: { Admission: 'vt-admission' },
    });
    mockGetVisits.mockResolvedValue([]);
    mockGetDocumentTypes.mockResolvedValue([]);
    mockCreateVisit.mockResolvedValue({ uuid: 'visit-1' });
    mockSaveVisitDocuments.mockResolvedValue({
      savedIds: [],
      uploadedUrls: {},
      failures: [],
    });
  });

  it('requires a visit type and start date before creating the visit', async () => {
    renderPanel();
    fireEvent.click(screen.getByTestId('stage-file'));
    await waitForEnabled();

    fireEvent.click(doneButton());

    expect(await screen.findByText('Select visit type')).toBeInTheDocument();
    expect(screen.getByText('Select start date')).toBeInTheDocument();
    expect(mockCreateVisit).not.toHaveBeenCalled();
  });

  it('rejects a future start date without creating the visit', async () => {
    renderPanel();
    fireEvent.click(screen.getByTestId('stage-file'));
    await waitForEnabled();
    chooseVisitType();
    setDate('add-visit-start-date', tomorrow());

    fireEvent.click(doneButton());

    expect(
      await screen.findByText('Visit date should not be in the future.'),
    ).toBeInTheDocument();
    expect(mockCreateVisit).not.toHaveBeenCalled();
  });

  it('rejects an end date before the start date', async () => {
    renderPanel();
    fireEvent.click(screen.getByTestId('stage-file'));
    await waitForEnabled();
    chooseVisitType();
    setDate('add-visit-start-date', today());
    setDate('add-visit-end-date', new Date(2020, 0, 1));

    fireEvent.click(doneButton());

    expect(
      await screen.findByText(
        'Start Date should not be greater than End Date.',
      ),
    ).toBeInTheDocument();
    expect(mockCreateVisit).not.toHaveBeenCalled();
  });

  it('blocks an overlapping visit without creating anything', async () => {
    mockGetVisits.mockResolvedValue([
      { period: { start: '2026-01-01T00:00:00.000Z' } },
    ]);
    renderPanel();
    fireEvent.click(screen.getByTestId('stage-file'));
    await waitForEnabled();
    chooseVisitType();
    setDate('add-visit-start-date', today());

    fireEvent.click(doneButton());

    expect(
      await screen.findByText(
        /These dates overlap an existing visit starting 2026-01-01\./,
      ),
    ).toBeInTheDocument();
    expect(mockCreateVisit).not.toHaveBeenCalled();
  });

  it('blocks submission when existing visits fail to load', async () => {
    mockGetVisits.mockRejectedValue(new Error('visits boom'));
    renderPanel();
    fireEvent.click(screen.getByTestId('stage-file'));
    chooseVisitType();
    setDate('add-visit-start-date', today());

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error' }),
      ),
    );
    expect(doneButton()).toBeDisabled();
    fireEvent.click(doneButton());
    expect(mockCreateVisit).not.toHaveBeenCalled();
  });

  it('keeps Done disabled until a document is staged', async () => {
    renderPanel();
    chooseVisitType();
    setDate('add-visit-start-date', new Date(2020, 5, 1));

    expect(doneButton()).toBeDisabled();

    fireEvent.click(screen.getByTestId('stage-file'));
    await waitForEnabled();
  });

  it('does not upload documents when visit creation fails', async () => {
    mockCreateVisit.mockRejectedValueOnce(new Error('visit boom'));
    const { onSaved } = renderPanel();
    fireEvent.click(screen.getByTestId('stage-file'));
    await waitForEnabled();
    chooseVisitType();
    setDate('add-visit-start-date', new Date(2020, 5, 1));

    fireEvent.click(doneButton());

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Visit not created', type: 'error' }),
      ),
    );
    expect(mockSaveVisitDocuments).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByTestId('staged-count')).toHaveTextContent('1');
  });

  it('retries document saving against the created visit without creating another', async () => {
    mockSaveVisitDocuments
      .mockResolvedValueOnce({
        savedIds: [],
        uploadedUrls: { 'file-1': 'https://files/scan.png' },
        failures: [{ fileName: 'scan.png', message: 'save boom' }],
      })
      .mockResolvedValueOnce({
        savedIds: ['entry-1'],
        uploadedUrls: {},
        failures: [],
      });
    const { onSaved } = renderPanel();
    fireEvent.click(screen.getByTestId('stage-file'));
    await waitForEnabled();
    chooseVisitType();
    setDate('add-visit-start-date', new Date(2020, 5, 1));

    fireEvent.click(doneButton());

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Visit created, documents not saved',
          type: 'warning',
        }),
      ),
    );
    expect(onSaved).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('modal-done'));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(mockCreateVisit).toHaveBeenCalledTimes(1);
    expect(mockSaveVisitDocuments).toHaveBeenCalledTimes(2);
  });

  it('asks for confirmation before closing with unsaved details', async () => {
    const { onClose } = renderPanel();
    fireEvent.click(screen.getByTestId('stage-file'));
    await waitForEnabled();
    chooseVisitType();

    fireEvent.click(screen.getByTestId('modal-cancel'));
    expect(screen.getByTestId('add-visit-discard-modal')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('discard-confirm'));
    expect(onClose).toHaveBeenCalled();
  });
});
