import { getFormattedError } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Encounter } from 'fhir/r4';
import { DocumentsSection } from '../DocumentsSection';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  getPatientEncounters: jest.fn(),
  getFormattedDocumentReferences: jest.fn(),
  deleteDocumentReference: jest.fn(),
  getDocumentTypes: jest.fn().mockResolvedValue([{ id: 't1', label: 'Rx' }]),
  uploadDocument: jest.fn(),
  saveDocuments: jest.fn(),
  dispatchAuditEvent: jest.fn(),
}));

global.URL.revokeObjectURL = jest.fn();

const mockAddNotification = jest.fn();

interface StubEntry {
  id: string;
  documentType: null;
  documentId: string;
  note: string;
  errors: Record<string, string>;
  files: StubDocument[];
}

interface StubDocument {
  id: string;
  fileName: string;
  url: string;
  note: string;
}

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: () => ({ addNotification: mockAddNotification }),
  useHasPrivilege: () => true,
  useActivePractitioner: () => ({ practitioner: { uuid: 'practitioner' } }),
  DocumentUpload: ({
    documents,
    onDocumentsChange,
  }: {
    documents: StubEntry[];
    onDocumentsChange: (documents: StubEntry[]) => void;
  }) => {
    const { useId } = jest.requireActual('react');
    const instance = useId();
    const files = documents.flatMap((entry) => entry.files);

    return (
      <div data-testid="document-upload" data-instance={instance}>
        <button
          data-testid="select-file"
          onClick={() =>
            onDocumentsChange([
              {
                id: `${instance}doc`,
                documentType: null,
                documentId: '',
                note: '',
                errors: {},
                files: [
                  ...files,
                  {
                    id: `${instance}f.png`,
                    fileName: 'f.png',
                    url: 'blob:f',
                    note: '',
                  },
                ],
              },
            ])
          }
        />
        {files.map((file) => (
          <span key={file.id} data-testid="pending">
            {file.fileName}
          </span>
        ))}
      </div>
    );
  },
}));

const {
  getPatientEncounters,
  getFormattedDocumentReferences,
  deleteDocumentReference,
  uploadDocument,
  saveDocuments,
} = jest.requireMock('@bahmni/services');

const DOC_TYPE_UUID = 'doc-enc-type-uuid';
const PATIENT = 'patient-uuid';

const visit = (id: string, start: string): Encounter => ({
  resourceType: 'Encounter',
  id,
  status: 'finished',
  class: { code: 'AMB' },
  meta: { tag: [{ code: 'visit' }] },
  subject: { reference: `Patient/${PATIENT}` },
  period: { start },
});

const docEncounter = (id: string, visitId: string): Encounter => ({
  resourceType: 'Encounter',
  id,
  status: 'finished',
  class: { code: 'AMB' },
  meta: { tag: [{ code: 'encounter' }] },
  subject: { reference: `Patient/${PATIENT}` },
  partOf: { reference: `Encounter/${visitId}` },
  type: [{ coding: [{ code: DOC_TYPE_UUID }] }],
});

const renderSection = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <DocumentsSection
        patientUuid={PATIENT}
        documentEncounterType={{
          uuid: DOC_TYPE_UUID,
          name: 'Patient Document',
        }}
        topLevelConcept="Document Type"
      />
    </QueryClientProvider>,
  );

describe('DocumentsSection integration with the real useVisitDocuments hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    uploadDocument.mockResolvedValue({ url: 'patient/f.png' });
  });

  it('keeps a failed visit’s pending document when another visit’s save re-keys the documents query', async () => {
    getPatientEncounters
      .mockResolvedValueOnce([
        visit('visit-1', '2026-06-29T09:00:00Z'),
        visit('visit-2', '2026-06-20T09:00:00Z'),
      ])
      .mockResolvedValue([
        visit('visit-1', '2026-06-29T09:00:00Z'),
        visit('visit-2', '2026-06-20T09:00:00Z'),
        docEncounter('doc-enc-1', 'visit-1'),
      ]);
    saveDocuments.mockImplementation(
      async ({
        target,
      }: {
        target: { createEncounterInVisit?: { visitUuid: string } };
      }) => {
        if (target.createEncounterInVisit?.visitUuid === 'visit-2') {
          throw new Error('Bundle rejected');
        }
        return {};
      },
    );

    let releaseDocuments: (docs: unknown[]) => void = () => {};
    getFormattedDocumentReferences.mockImplementation(
      () =>
        new Promise((resolve) => {
          releaseDocuments = resolve as (docs: unknown[]) => void;
        }),
    );

    renderSection();

    const [visit1Widget, visit2Widget] =
      await screen.findAllByTestId('document-upload');
    const visit2Instance = visit2Widget.getAttribute('data-instance')!;
    fireEvent.click(visit1Widget.querySelector('button')!);
    fireEvent.click(visit2Widget.querySelector('button')!);
    await waitFor(() =>
      expect(screen.getAllByTestId('pending')).toHaveLength(2),
    );

    await waitFor(() =>
      expect(screen.getByTestId('save-documents')).not.toBeDisabled(),
    );
    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() =>
      expect(getFormattedDocumentReferences).toHaveBeenCalled(),
    );
    expect(
      screen.queryByTestId('document-section-skeleton'),
    ).not.toBeInTheDocument();
    expect(screen.getAllByTestId('document-upload')[1]).toHaveAttribute(
      'data-instance',
      visit2Instance,
    );
    await waitFor(() =>
      expect(screen.getAllByTestId('pending')).toHaveLength(1),
    );

    releaseDocuments([]);
    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'warning' }),
      ),
    );
    const [, failedVisitWidget] = screen.getAllByTestId('document-upload');
    expect(failedVisitWidget).toHaveTextContent('f.png');
    expect(screen.getAllByTestId('pending')).toHaveLength(1);
  });

  it('expands and tags only the open visit, and shows the documents icon on the visit that has documents', async () => {
    getPatientEncounters.mockResolvedValue([
      visit('visit-new', '2026-06-30T09:00:00Z'),
      {
        ...visit('visit-old', '2026-06-01T09:00:00Z'),
        period: { start: '2026-06-01T09:00:00Z', end: '2026-06-01T11:00:00Z' },
      },
      docEncounter('doc-enc-1', 'visit-old'),
    ]);
    getFormattedDocumentReferences.mockResolvedValue([
      {
        id: 'doc-1',
        documentIdentifier: 'Rx-1',
        documentType: 'Prescription',
        uploadedOn: '2026-06-01T09:20:00Z',
        documentUrl: '100/doc-1.png',
        contentType: 'image/png',
        attachments: [],
        encounterId: 'doc-enc-1',
      },
    ]);

    renderSection();

    const headings = await screen.findAllByRole('button', { name: /^visit/i });
    expect(headings.map((h) => h.getAttribute('aria-expanded'))).toEqual([
      'true',
      'false',
    ]);
    expect(within(headings[0]).getByText('Active')).toBeInTheDocument();
    expect(within(headings[1]).queryByText('Active')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(screen.getAllByRole('button', { name: /^visit/i })[1]).getByRole(
          'img',
          { name: 'Visit has documents' },
        ),
      ).toBeInTheDocument(),
    );
    expect(
      within(headings[0]).queryByRole('img', { name: 'Visit has documents' }),
    ).not.toBeInTheDocument();
  });

  describe('deleting a document', () => {
    const createDocument = (overrides = {}) => ({
      id: 'doc-a',
      documentIdentifier: 'Rx-A',
      documentType: 'Prescription',
      uploadedOn: '2026-06-01T09:20:00Z',
      documentUrl: '100/doc-a.png',
      contentType: 'image/png',
      attachments: [],
      encounterId: 'doc-enc-1',
      ...overrides,
    });
    const prescription = createDocument();
    const labReport = createDocument({
      id: 'doc-b',
      documentIdentifier: 'Lab-B',
      documentType: 'Lab report',
      documentUrl: '100/doc-b.png',
    });
    const showOneVisitWithDocuments = () =>
      getPatientEncounters.mockResolvedValue([
        visit('visit-1', '2026-06-29T09:00:00Z'),
        docEncounter('doc-enc-1', 'visit-1'),
      ]);
    const deleteButtons = () =>
      screen.queryAllByRole('button', { name: 'Delete document' });
    const deleteDialog = () =>
      screen.getByRole('dialog', { name: 'Delete document' });
    const confirmDelete = async (user: ReturnType<typeof userEvent.setup>) =>
      user.click(
        within(deleteDialog()).getByRole('button', { name: /Delete$/ }),
      );

    describe('Happy Paths', () => {
      it('removes the deleted document from the list after the list is refetched', async () => {
        showOneVisitWithDocuments();
        getFormattedDocumentReferences
          .mockResolvedValueOnce([prescription, labReport])
          .mockResolvedValue([labReport]);
        deleteDocumentReference.mockResolvedValue(undefined);
        const user = userEvent.setup();
        renderSection();
        const [deletePrescription] = await screen.findAllByRole('button', {
          name: 'Delete document',
        });

        await user.click(deletePrescription);
        await confirmDelete(user);

        await waitFor(() =>
          expect(screen.queryByText('Prescription')).not.toBeInTheDocument(),
        );
        expect(deleteDocumentReference).toHaveBeenCalledTimes(1);
        expect(deleteDocumentReference).toHaveBeenCalledWith('doc-a');
        expect(screen.getByText('Lab report')).toBeInTheDocument();
        expect(deleteButtons()).toHaveLength(1);
        expect(getFormattedDocumentReferences).toHaveBeenCalledTimes(2);
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'success' }),
        );
      });
    });

    describe('Sad Paths', () => {
      it('shows an error and keeps both documents listed when the delete fails', async () => {
        showOneVisitWithDocuments();
        getFormattedDocumentReferences.mockResolvedValue([
          prescription,
          labReport,
        ]);
        deleteDocumentReference.mockRejectedValue(new Error('Server error'));
        const user = userEvent.setup();
        renderSection();
        const [deletePrescription] = await screen.findAllByRole('button', {
          name: 'Delete document',
        });

        await user.click(deletePrescription);
        await confirmDelete(user);

        await waitFor(() =>
          expect(mockAddNotification).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'error' }),
          ),
        );
        expect(screen.getByText('Prescription')).toBeInTheDocument();
        expect(screen.getByText('Lab report')).toBeInTheDocument();
        expect(getFormattedDocumentReferences).toHaveBeenCalledTimes(1);
      });

      it('reports the delete as done and shows the load error when the list cannot be refreshed afterwards', async () => {
        const failure = new Error('List unavailable');
        showOneVisitWithDocuments();
        getFormattedDocumentReferences
          .mockResolvedValueOnce([prescription, labReport])
          .mockRejectedValue(failure);
        deleteDocumentReference.mockResolvedValue(undefined);
        const user = userEvent.setup();
        renderSection();
        const [deletePrescription] = await screen.findAllByRole('button', {
          name: 'Delete document',
        });

        await user.click(deletePrescription);
        await confirmDelete(user);

        expect(
          await screen.findByText(getFormattedError(failure).message),
        ).toBeInTheDocument();
        expect(deleteDocumentReference).toHaveBeenCalledTimes(1);
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'success' }),
        );
        expect(mockAddNotification).not.toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error' }),
        );
      });
    });

    describe('Edge Cases', () => {
      it('keeps the visit and its upload section when its only document is deleted', async () => {
        showOneVisitWithDocuments();
        getFormattedDocumentReferences
          .mockResolvedValueOnce([prescription])
          .mockResolvedValue([]);
        deleteDocumentReference.mockResolvedValue(undefined);
        const user = userEvent.setup();
        renderSection();
        const [deletePrescription] = await screen.findAllByRole('button', {
          name: 'Delete document',
        });

        await user.click(deletePrescription);
        await confirmDelete(user);

        await waitFor(() =>
          expect(screen.queryByText('Prescription')).not.toBeInTheDocument(),
        );
        expect(deleteButtons()).toHaveLength(0);
        expect(
          screen.getByRole('button', { name: /^visit/i }),
        ).toBeInTheDocument();
        expect(screen.getByTestId('document-upload')).toBeInTheDocument();
      });
    });
  });
});
