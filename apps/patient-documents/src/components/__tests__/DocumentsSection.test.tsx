import { getFormattedError } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { DocumentsSection } from '../DocumentsSection';

expect.extend(toHaveNoViolations);

const mockDeleteDocumentReference = jest.fn();
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  deleteDocumentReference: (...args: unknown[]) =>
    mockDeleteDocumentReference(...args),
  getDocumentTypes: jest
    .fn()
    .mockResolvedValue([{ id: 'type-1', label: 'Prescription' }]),
}));

interface StubDocument {
  id: string;
  fileName: string;
  url: string;
  uploadedUrl?: string;
}

interface SaveSummary {
  savedCount: number;
  failures: { fileName: string; message: string }[];
}
const resultOf = ({ savedCount, failures }: SaveSummary) => ({
  savedIds: Array.from({ length: savedCount }, (_, index) => `saved-${index}`),
  uploadedUrls: {},
  failures,
});

global.URL.revokeObjectURL = jest.fn();

const mockAddNotification = jest.fn();
const mockHasPrivilege = jest.fn();
const mockSave = jest.fn();
const mockUpload = jest.fn();
jest.mock('../../services/visitDocumentSaveService', () => ({
  saveVisitDocuments: (...args: unknown[]) => mockSave(...args),
  uploadDocumentFiles: (...args: unknown[]) => mockUpload(...args),
}));

let mockNextDocumentId = 0;

interface StubEntry {
  id: string;
  documentType: null;
  documentId: string;
  note: string;
  files: StubDocument[];
  errors: Record<string, string>;
}

const emptyEntry = (id: string): StubEntry => ({
  id,
  documentType: null,
  documentId: '',
  note: '',
  files: [],
  errors: {},
});

interface StubWidgetProps {
  documents: StubEntry[];
  onDocumentsChange: (documents: StubEntry[]) => void;
  isSaving: boolean;
  defaultOption?: string | null;
}
jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useNotification: () => ({ addNotification: mockAddNotification }),
  useHasPrivilege: (...args: unknown[]) => mockHasPrivilege(...args),
  useActivePractitioner: () => ({
    practitioner: { uuid: 'practitioner-uuid' },
  }),
  DocumentUpload: ({
    documents,
    onDocumentsChange,
    isSaving,
    defaultOption,
  }: StubWidgetProps) => {
    const shown = documents.length > 0 ? documents : [emptyEntry('new')];
    return (
      <div
        data-testid="document-upload"
        data-saving={String(isSaving)}
        data-default-option={defaultOption ?? ''}
        data-documents={JSON.stringify(
          documents.flatMap((entry) => entry.files),
        )}
      >
        {shown.map((entry) => (
          <button
            key={entry.id}
            data-testid="select-file"
            aria-label="Select file"
            onClick={() => {
              const fileId = `pending-${mockNextDocumentId++}`;
              const file = {
                id: fileId,
                fileName: `${fileId}.png`,
                url: `blob:${fileId}`,
              };
              onDocumentsChange(
                shown.map((candidate) =>
                  candidate.id === entry.id
                    ? { ...candidate, files: [...candidate.files, file] }
                    : candidate,
                ),
              );
            }}
          />
        ))}
        <button
          data-testid="add-document"
          aria-label="Add document"
          onClick={() =>
            onDocumentsChange([
              ...shown,
              emptyEntry(`doc-${mockNextDocumentId++}`),
            ])
          }
        />
        <button
          data-testid="discard-file"
          aria-label="Discard file"
          onClick={() =>
            onDocumentsChange(shown.map((entry) => ({ ...entry, files: [] })))
          }
        />
      </div>
    );
  },
}));

const documentsOf = (widget: HTMLElement): StubDocument[] =>
  JSON.parse(widget.getAttribute('data-documents') ?? '[]');

const mockUseVisitDocuments = jest.fn();
const mockRefetch = jest.fn();
jest.mock('../../hooks/useVisitDocuments', () => ({
  useVisitDocuments: (...args: unknown[]) => mockUseVisitDocuments(...args),
}));

const documentEncounterType = {
  uuid: 'doc-enc-type-uuid',
  name: 'Patient Document',
};

const imageDoc = {
  id: 'doc-image',
  documentIdentifier: 'Rx-image',
  documentType: 'Prescription',
  uploadedOn: '2026-06-29T09:20:00Z',
  documentUrl: '100/doc-image.png',
  contentType: 'image/png',
  attachments: [],
  description: 'take twice daily',
  encounterId: 'doc-enc-1',
};
const videoDoc = {
  id: 'doc-video',
  documentIdentifier: 'Scan-video',
  documentType: 'Report',
  uploadedOn: '2026-06-29T09:21:00Z',
  documentUrl: '100/doc-video.mp4',
  contentType: 'video/mp4',
  attachments: [],
  encounterId: 'doc-enc-1',
};
const pdfDoc = {
  id: 'doc-pdf',
  documentIdentifier: 'Note-pdf',
  uploadedOn: '2026-06-29T09:22:00Z',
  documentUrl: '100/doc-pdf.pdf',
  contentType: 'application/pdf',
  attachments: [],
  encounterId: 'doc-enc-1',
};

const visitGroups = [
  {
    visit: {
      resourceType: 'Encounter',
      id: 'visit-1',
      period: { start: '2026-06-29T09:00:00Z', end: '2026-06-29T12:00:00Z' },
    },
    documents: [imageDoc, videoDoc, pdfDoc],
    documentEncounter: {
      resourceType: 'Encounter',
      id: 'doc-enc-1',
      status: 'finished',
      subject: { reference: 'Patient/patient-uuid' },
      partOf: { reference: 'Encounter/visit-1' },
    },
  },
  {
    visit: {
      resourceType: 'Encounter',
      id: 'visit-2',
      period: { start: '2026-06-20T09:00:00Z' },
    },
    documents: [],
  },
  {
    visit: {
      resourceType: 'Encounter',
      id: 'visit-3',
      period: { start: '2026-06-10T09:00:00Z', end: '2026-06-10T11:00:00Z' },
    },
    documents: [],
  },
];

const SEARCH_HREF =
  '/bahmni/document-upload/?encounterType=Patient%20Document#/search';

let queryClient: QueryClient;

const renderSection = (
  topLevelConcept?: string | null,
  defaultOption?: string | null,
) => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <DocumentsSection
        patientUuid="patient-uuid"
        documentEncounterType={documentEncounterType}
        topLevelConcept={topLevelConcept}
        defaultOption={defaultOption}
        searchHref={SEARCH_HREF}
      />
    </QueryClientProvider>,
  );
};

describe('DocumentsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHasPrivilege.mockReturnValue(true);
    mockDeleteDocumentReference.mockResolvedValue(undefined);
    mockRefetch.mockResolvedValue(undefined);
    mockUpload.mockResolvedValue({ uploadedUrls: {}, failures: [] });
    mockSave.mockImplementation(
      async ({ documents }: { documents: StubEntry[] }) => ({
        savedIds: documents.map((document) => document.id),
        uploadedUrls: {},
        failures: [],
      }),
    );
    mockUseVisitDocuments.mockReturnValue({
      visitGroups,
      isLoading: false,
      refetch: mockRefetch,
    });
  });

  it('shows the loading state and no content while loading', () => {
    mockUseVisitDocuments.mockReturnValue({
      visitGroups: [],
      isLoading: true,
      refetch: mockRefetch,
    });

    const { container } = renderSection();

    expect(screen.getByTestId('document-section-skeleton')).toBeInTheDocument();
    expect(screen.queryAllByTestId('document-upload')).toHaveLength(0);
    expect(container.querySelectorAll('.cds--accordion__heading')).toHaveLength(
      0,
    );
  });

  it('surfaces a load error instead of silently rendering nothing', () => {
    mockUseVisitDocuments.mockReturnValue({
      visitGroups: [],
      isLoading: false,
      error: new Error('Failed to load documents'),
      refetch: mockRefetch,
    });

    renderSection();

    expect(screen.getByText('Failed to load documents')).toBeInTheDocument();
    expect(screen.queryAllByTestId('document-upload')).toHaveLength(0);
  });

  it('notifies when document types fail to load, without blocking upload', async () => {
    const { getDocumentTypes } = jest.requireMock('@bahmni/services');
    getDocumentTypes.mockRejectedValueOnce(new Error('types boom'));

    renderSection('Patient Document');

    await waitFor(() =>
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error' }),
      ),
    );
    expect(screen.getAllByTestId('document-upload').length).toBeGreaterThan(0);
  });

  it('renders nothing when the patient has no visits', () => {
    mockUseVisitDocuments.mockReturnValue({
      visitGroups: [],
      isLoading: false,
      refetch: mockRefetch,
    });

    const { container } = renderSection();

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryAllByTestId('document-upload')).toHaveLength(0);
  });

  it('renders an accordion and an upload widget per visit', () => {
    const { container } = renderSection();

    expect(container.querySelector('.cds--accordion')).toBeInTheDocument();
    expect(screen.getAllByTestId('document-upload')).toHaveLength(3);
  });

  it('hands the default document type option to every upload widget', () => {
    renderSection('Patient Document', 'Patient file');

    screen
      .getAllByTestId('document-upload')
      .forEach((widget) =>
        expect(widget).toHaveAttribute('data-default-option', 'Patient file'),
      );
  });

  it('renders saved documents with their type and note', () => {
    renderSection();

    expect(screen.getByText('Prescription')).toBeInTheDocument();
    expect(screen.getByText('Report')).toBeInTheDocument();
    expect(screen.getByDisplayValue('take twice daily')).toBeInTheDocument();
  });

  describe('visit header documents icon', () => {
    const iconLabel = 'Visit has documents';
    const headingOf = (index: number) =>
      document.querySelectorAll('.cds--accordion__heading')[index];

    it('shows the icon with a tooltip and label only on a visit that has documents', () => {
      renderSection();

      const icons = screen.getAllByRole('img', { name: iconLabel });
      expect(icons).toHaveLength(1);
      expect(headingOf(0)).toContainElement(icons[0]);
      expect(icons[0].parentElement).toHaveAttribute('title', iconLabel);
      expect(headingOf(1)).not.toContainElement(icons[0]);
      expect(headingOf(2)).not.toContainElement(icons[0]);
    });

    it('keeps the icon on the header when the visit is collapsed', async () => {
      const user = userEvent.setup();
      renderSection();
      const heading = screen.getAllByRole('button', { name: /^visit/i })[0];

      // Only the active visit opens by default, so expand this ended visit first, then collapse it.
      await user.click(heading);
      expect(heading).toHaveAttribute('aria-expanded', 'true');
      await user.click(heading);

      expect(heading).toHaveAttribute('aria-expanded', 'false');
      expect(heading).toContainElement(
        screen.getByRole('img', { name: iconLabel }),
      );
    });

    it('shows no icon for a visit that only has unsaved files', () => {
      renderSection();

      fireEvent.click(screen.getAllByTestId('select-file')[1]);

      expect(screen.getAllByRole('img', { name: iconLabel })).toHaveLength(1);
      expect(headingOf(1)).not.toContainElement(
        screen.getByRole('img', { name: iconLabel }),
      );
    });

    it('shows the icon once the documents are saved and the list refreshes', async () => {
      renderSection();
      fireEvent.click(screen.getAllByTestId('select-file')[1]);
      mockRefetch.mockImplementationOnce(async () => {
        mockUseVisitDocuments.mockReturnValue({
          visitGroups: [
            visitGroups[0],
            { ...visitGroups[1], documents: [imageDoc] },
            visitGroups[2],
          ],
          isLoading: false,
          refetch: mockRefetch,
        });
      });

      fireEvent.click(screen.getByTestId('save-documents'));

      await waitFor(() =>
        expect(screen.getAllByRole('img', { name: iconLabel })).toHaveLength(2),
      );
      expect(headingOf(1)).toContainElement(
        screen.getAllByRole('img', { name: iconLabel })[1],
      );
    });

    it('gives every visit with documents its own distinct icon id', () => {
      mockUseVisitDocuments.mockReturnValue({
        visitGroups: [
          { ...visitGroups[0], documents: [imageDoc] },
          { ...visitGroups[1], documents: [videoDoc] },
          { ...visitGroups[2], documents: [pdfDoc] },
        ],
        isLoading: false,
        refetch: mockRefetch,
      });

      renderSection();

      const icons = screen.getAllByRole('img', { name: iconLabel });
      expect(icons).toHaveLength(3);
      expect(new Set(icons.map((icon) => icon.id)).size).toBe(3);
    });

    it('shows no icon on any header when no visit has documents', () => {
      mockUseVisitDocuments.mockReturnValue({
        visitGroups: visitGroups.map((group) => ({ ...group, documents: [] })),
        isLoading: false,
        refetch: mockRefetch,
      });

      renderSection();

      expect(screen.queryAllByRole('img', { name: iconLabel })).toHaveLength(0);
    });
  });

  it('shows one thumbnail per document and previews all its attachments on click', async () => {
    const user = userEvent.setup();
    mockUseVisitDocuments.mockReturnValue({
      visitGroups: [
        {
          ...visitGroups[0],
          documents: [
            {
              ...imageDoc,
              id: 'multi',
              attachments: [
                { url: '100/first.png', contentType: 'image/png' },
                { url: '100/second.png', contentType: 'image/png' },
                { url: '100/third.pdf', contentType: 'application/pdf' },
              ],
            },
          ],
        },
      ],
      isLoading: false,
      refetch: mockRefetch,
    });

    renderSection();

    // The only visit here is ended, so it starts collapsed; open it like a real user would.
    await user.click(screen.getByRole('button', { name: /^visit/i }));
    expect(screen.getAllByTestId('multi-test-id')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('multi-test-id'));
    expect(
      screen.getByTestId('multi-attachment-0-test-id'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('multi-attachment-1-test-id'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('multi-attachment-2-test-id'),
    ).toBeInTheDocument();
  });

  it('reuses an existing encounter as the save target when one exists, otherwise creates one', async () => {
    renderSection();

    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    fireEvent.click(screen.getAllByTestId('select-file')[1]);
    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));
    const targets = mockSave.mock.calls.map(([input]) => input.target);
    expect(targets[0]).toEqual({
      encounterUuid: 'doc-enc-1',
      existingEncounter: {
        resourceType: 'Encounter',
        id: 'doc-enc-1',
        status: 'finished',
        subject: { reference: 'Patient/patient-uuid' },
        partOf: { reference: 'Encounter/visit-1' },
      },
    });
    expect(targets[1]).toEqual({
      createEncounterInVisit: {
        visitUuid: 'visit-2',
        encounterTypeUuid: 'doc-enc-type-uuid',
        encounterTypeDisplay: 'Patient Document',
        visitPeriod: { start: '2026-06-20T09:00:00Z' },
      },
    });
  });

  describe('active visit', () => {
    const closedVisit = (id: string) => ({
      visit: {
        resourceType: 'Encounter',
        id,
        period: { start: '2026-06-01T09:00:00Z', end: '2026-06-01T11:00:00Z' },
      },
      documents: [],
    });
    const activeVisit = (id: string) => ({
      visit: {
        resourceType: 'Encounter',
        id,
        period: { start: '2026-06-30T09:00:00Z' },
      },
      documents: [],
    });
    const showGroups = (groups: unknown[]) =>
      mockUseVisitDocuments.mockReturnValue({
        visitGroups: groups,
        isLoading: false,
        refetch: mockRefetch,
      });
    const visitHeadings = () =>
      screen.queryAllByRole('button', { name: /^visit/i });
    const expandedStates = () =>
      visitHeadings().map((heading) => heading.getAttribute('aria-expanded'));
    const rerenderSection = (rerender: (ui: React.ReactElement) => void) =>
      rerender(
        <QueryClientProvider client={queryClient}>
          <DocumentsSection
            patientUuid="patient-uuid"
            documentEncounterType={documentEncounterType}
            searchHref={SEARCH_HREF}
          />
        </QueryClientProvider>,
      );

    describe('default expanded state', () => {
      it.each([
        [
          'the active visit is not first listed',
          visitGroups,
          ['false', 'true', 'false'],
        ],
        [
          'the active visit is first listed',
          [activeVisit('a'), closedVisit('b'), closedVisit('c')],
          ['true', 'false', 'false'],
        ],
        ['a single visit is active', [activeVisit('a')], ['true']],
        [
          'a visit has no period at all',
          [{ visit: { resourceType: 'Encounter', id: 'a' }, documents: [] }],
          ['true'],
        ],
        [
          'several visits are active',
          [activeVisit('a'), activeVisit('b'), closedVisit('c')],
          ['true', 'true', 'false'],
        ],
        [
          'no visit is active',
          [closedVisit('a'), closedVisit('b')],
          ['false', 'false'],
        ],
        ['a single visit is closed', [closedVisit('a')], ['false']],
      ])('expands the right visits when %s', (_, groups, expected) => {
        showGroups(groups);

        renderSection();

        expect(expandedStates()).toEqual(expected);
      });

      it('renders no accordion when there are no visits', () => {
        showGroups([]);

        renderSection();

        expect(visitHeadings()).toHaveLength(0);
      });
    });

    describe('Active tag', () => {
      it('shows the Active tag on the active visit only, and not on ended visits', () => {
        renderSection();

        const taggedHeadings = screen.getAllByRole('button', {
          name: /^visit.*active$/i,
        });
        expect(taggedHeadings).toHaveLength(1);
        expect(taggedHeadings[0]).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getAllByText('Active')).toHaveLength(1);
      });

      it('shows no Active tag when no visit is active', () => {
        showGroups([closedVisit('a'), closedVisit('b')]);

        renderSection();

        expect(screen.queryByText('Active')).not.toBeInTheDocument();
      });

      it('keeps the Active tag in the heading name when the visit is collapsed', async () => {
        const user = userEvent.setup();
        renderSection();

        await user.click(visitHeadings()[1]);

        expect(visitHeadings()[1]).toHaveAttribute('aria-expanded', 'false');
        expect(
          screen.getByRole('button', { name: /^visit.*active$/i }),
        ).toBeInTheDocument();
      });
    });

    describe('visit with both documents and Active tag', () => {
      const activeWithDocuments = () => ({
        ...activeVisit('a'),
        documents: [imageDoc],
      });
      const combinedHeading = () =>
        screen.getByRole('button', { name: /^visit.*has documents.*active$/i });

      it('shows the document icon before the Active tag in the same heading', () => {
        showGroups([activeWithDocuments(), closedVisit('b')]);

        renderSection();

        const heading = combinedHeading();
        const icon = within(heading).getByRole('img', {
          name: 'Visit has documents',
        });
        const tag = within(heading).getByText('Active');
        expect(
          icon.compareDocumentPosition(tag) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      });

      it('keeps both the icon and the Active tag when the visit is collapsed', async () => {
        const user = userEvent.setup();
        showGroups([activeWithDocuments(), closedVisit('b')]);
        renderSection();

        await user.click(combinedHeading());

        expect(combinedHeading()).toHaveAttribute('aria-expanded', 'false');
        expect(
          within(combinedHeading()).getByRole('img', {
            name: 'Visit has documents',
          }),
        ).toBeInTheDocument();
        expect(
          within(combinedHeading()).getByText('Active'),
        ).toBeInTheDocument();
      });

      it('has no accessibility violations expanded or collapsed', async () => {
        const user = userEvent.setup();
        showGroups([activeWithDocuments(), closedVisit('b')]);
        const { container } = renderSection();

        expect(await axe(container)).toHaveNoViolations();

        await user.click(combinedHeading());

        expect(await axe(container)).toHaveNoViolations();
      });
    });

    describe('toggling', () => {
      it('lets the user toggle visits and keeps that choice when the data is refetched', async () => {
        const user = userEvent.setup();
        const { rerender } = renderSection();

        await user.click(visitHeadings()[0]);
        await user.click(visitHeadings()[1]);
        expect(expandedStates()).toEqual(['true', 'false', 'false']);

        showGroups(JSON.parse(JSON.stringify(visitGroups)));
        rerenderSection(rerender);

        expect(expandedStates()).toEqual(['true', 'false', 'false']);
      });

      it('applies the new default when a refetch changes which visit is active', () => {
        showGroups([activeVisit('a'), closedVisit('b')]);
        const { rerender } = renderSection();
        expect(expandedStates()).toEqual(['true', 'false']);

        showGroups([closedVisit('a'), closedVisit('b')]);
        rerenderSection(rerender);

        expect(expandedStates()).toEqual(['false', 'false']);
        expect(screen.queryByText('Active')).not.toBeInTheDocument();
      });

      it('collapses an untouched visit that stops being active on refetch while keeping another visit’s manual expansion', async () => {
        const user = userEvent.setup();
        showGroups([activeVisit('a'), closedVisit('b')]);
        const { rerender } = renderSection();

        await user.click(visitHeadings()[1]);
        expect(expandedStates()).toEqual(['true', 'true']);

        showGroups([closedVisit('a'), closedVisit('b')]);
        rerenderSection(rerender);

        // 'a' was never toggled, so its change from open to closed proves the new default was applied;
        // 'b' was manually expanded and its default did not change, so it keeps the user's choice.
        expect(expandedStates()).toEqual(['false', 'true']);
        expect(screen.queryByText('Active')).not.toBeInTheDocument();
      });

      it('keeps the pending file and the enabled Save button when its visit stops being active and collapses on refetch', async () => {
        const user = userEvent.setup();
        showGroups([activeVisit('a'), closedVisit('b')]);
        const { rerender } = renderSection();
        await user.click(screen.getAllByTestId('select-file')[0]);
        expect(screen.getByTestId('save-documents')).toBeEnabled();

        showGroups([closedVisit('a'), closedVisit('b')]);
        rerenderSection(rerender);

        expect(visitHeadings()[0]).toHaveAttribute('aria-expanded', 'false');
        expect(
          documentsOf(screen.getAllByTestId('document-upload')[0]),
        ).toHaveLength(1);
        expect(screen.getByTestId('save-documents')).toBeEnabled();

        await user.click(visitHeadings()[0]);
        expect(
          documentsOf(screen.getAllByTestId('document-upload')[0]),
        ).toHaveLength(1);
      });

      it('expands and tags a visit that becomes active on refetch', () => {
        showGroups([closedVisit('a'), closedVisit('b')]);
        const { rerender } = renderSection();

        showGroups([activeVisit('n'), closedVisit('a'), closedVisit('b')]);
        rerenderSection(rerender);

        expect(expandedStates()).toEqual(['true', 'false', 'false']);
        expect(screen.getAllByText('Active')).toHaveLength(1);
      });

      it('toggles the accordion when the Active tag itself is clicked', async () => {
        const user = userEvent.setup();
        renderSection();
        const heading = visitHeadings()[1];
        expect(heading).toHaveAttribute('aria-expanded', 'true');

        await user.click(within(heading).getByText('Active'));
        expect(heading).toHaveAttribute('aria-expanded', 'false');

        await user.click(within(heading).getByText('Active'));
        expect(heading).toHaveAttribute('aria-expanded', 'true');
      });

      it('keeps the user’s expand/collapse choice after saving documents and refetching', async () => {
        const user = userEvent.setup();
        showGroups([activeVisit('a'), closedVisit('b')]);
        renderSection();

        await user.click(visitHeadings()[1]);
        expect(expandedStates()).toEqual(['true', 'true']);
        await user.click(screen.getAllByTestId('select-file')[0]);
        mockRefetch.mockImplementationOnce(async () => {
          showGroups([
            { ...activeVisit('a'), documents: [imageDoc] },
            closedVisit('b'),
          ]);
        });

        await user.click(screen.getByTestId('save-documents'));

        await waitFor(() =>
          expect(
            screen.getByRole('img', { name: 'Visit has documents' }),
          ).toBeInTheDocument(),
        );
        expect(expandedStates()).toEqual(['true', 'true']);
      });

      it('keeps a pending file in the active visit when it is collapsed and expanded again', async () => {
        const user = userEvent.setup();
        renderSection();

        await user.click(screen.getAllByTestId('select-file')[1]);
        await user.click(visitHeadings()[1]);
        await user.click(visitHeadings()[1]);

        expect(visitHeadings()[1]).toHaveAttribute('aria-expanded', 'true');
        expect(
          documentsOf(screen.getAllByTestId('document-upload')[1]),
        ).toHaveLength(1);
      });
    });

    describe('keyboard', () => {
      it('toggles the focused visit heading with Enter and Space', async () => {
        const user = userEvent.setup();
        renderSection();
        const heading = visitHeadings()[0];

        await user.tab();
        expect(heading).toHaveFocus();

        await user.keyboard('{Enter}');
        expect(heading).toHaveAttribute('aria-expanded', 'true');

        await user.keyboard(' ');
        expect(heading).toHaveAttribute('aria-expanded', 'false');
      });

      it('toggles the active, tagged heading with Enter and Space, with no focusable tag or icon inside it', async () => {
        const user = userEvent.setup();
        showGroups([
          { ...activeVisit('a'), documents: [imageDoc] },
          closedVisit('b'),
        ]);
        renderSection();
        const heading = visitHeadings()[0];

        heading.focus();
        expect(heading).toHaveFocus();
        expect(heading.querySelectorAll('button, a, [tabindex]')).toHaveLength(
          0,
        );

        await user.keyboard('{Enter}');
        expect(heading).toHaveAttribute('aria-expanded', 'false');

        await user.keyboard(' ');
        expect(heading).toHaveAttribute('aria-expanded', 'true');
      });
    });

    describe('accessibility', () => {
      it('has no violations with an active visit expanded and tagged', async () => {
        const { container } = renderSection();

        expect(await axe(container)).toHaveNoViolations();
      });

      it('has no violations with the active visit collapsed', async () => {
        const user = userEvent.setup();
        const { container } = renderSection();

        await user.click(visitHeadings()[1]);

        expect(await axe(container)).toHaveNoViolations();
      });

      it('has no violations when no visit is active', async () => {
        showGroups([closedVisit('a'), closedVisit('b')]);
        const { container } = renderSection();

        expect(await axe(container)).toHaveNoViolations();
      });
    });
  });

  it('renders the footer with back to search on one end and save on the other', () => {
    renderSection();

    const backToSearch = screen.getByTestId('back-to-search');
    expect(backToSearch).toHaveTextContent('Back to search patient');
    expect(backToSearch).toHaveAttribute('href', SEARCH_HREF);
    expect(screen.getByTestId('save-documents')).toHaveTextContent('Save');
  });

  it('keeps save disabled until a visit has a document waiting to be saved', () => {
    renderSection();

    expect(screen.getByTestId('save-documents')).toBeDisabled();

    fireEvent.click(screen.getAllByTestId('select-file')[0]);

    expect(screen.getByTestId('save-documents')).toBeEnabled();
  });

  it('shows a loading indicator in place of save while the save is in flight', async () => {
    let finishSave: (summary: unknown) => void = () => {};
    mockSave.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSave = resolve;
        }),
    );
    renderSection();
    fireEvent.click(screen.getAllByTestId('select-file')[0]);

    fireEvent.click(screen.getByTestId('save-documents'));

    expect(
      await screen.findByTestId('save-documents-loading'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('save-documents')).not.toBeInTheDocument();

    await act(async () =>
      finishSave(resultOf({ savedCount: 1, failures: [] })),
    );

    expect(screen.getByTestId('save-documents')).toBeInTheDocument();
  });

  it('saves every visit holding a pending document when the footer save is clicked', async () => {
    renderSection();

    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    fireEvent.click(screen.getAllByTestId('select-file')[2]);
    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));
  });

  it('refreshes the list once for the whole save, not once per visit', async () => {
    renderSection();
    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    fireEvent.click(screen.getAllByTestId('select-file')[2]);

    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() => expect(mockRefetch).toHaveBeenCalledTimes(1));
    expect(mockSave).toHaveBeenCalledTimes(2);
  });

  it('keeps save unavailable until the refresh that updates the save target has landed', async () => {
    let finishRefresh: () => void = () => {};
    mockRefetch.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishRefresh = () => resolve();
        }),
    );
    renderSection();
    fireEvent.click(screen.getAllByTestId('select-file')[0]);

    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() => expect(mockRefetch).toHaveBeenCalled());
    expect(screen.getByTestId('save-documents-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('save-documents')).not.toBeInTheDocument();

    await act(async () => finishRefresh());

    expect(screen.getByTestId('save-documents')).toBeInTheDocument();
  });

  it('keeps save enabled after discarding one of two pending visits', () => {
    renderSection();
    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    fireEvent.click(screen.getAllByTestId('select-file')[1]);

    fireEvent.click(screen.getAllByTestId('discard-file')[0]);

    expect(screen.getByTestId('save-documents')).toBeEnabled();
  });

  it('does not save visits with nothing pending', async () => {
    renderSection();

    fireEvent.click(screen.getAllByTestId('select-file')[1]);
    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
  });

  it("saves each visit's pending documents with the default type and the active practitioner", async () => {
    renderSection('Patient Document');
    await waitFor(() =>
      expect(
        jest.requireMock('@bahmni/services').getDocumentTypes,
      ).toHaveBeenCalled(),
    );

    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    fireEvent.click(screen.getAllByTestId('add-document')[0]);
    fireEvent.click(screen.getAllByTestId('select-file')[1]);
    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    const [input] = mockSave.mock.calls[0];
    expect(input).toEqual(
      expect.objectContaining({
        patientUuid: 'patient-uuid',
        encounterTypeName: 'Patient Document',
        authorPractitionerUuid: 'practitioner-uuid',
        defaultDocumentType: { id: 'type-1', label: 'Prescription' },
      }),
    );
    expect(input.documents).toHaveLength(2);
  });

  it('saves several files picked into one document as a single document', async () => {
    renderSection();

    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    const { documents } = mockSave.mock.calls[0][0];
    expect(documents).toHaveLength(1);
    expect(documents[0].files).toHaveLength(3);
  });

  it('ignores a document with no files when saving and when counting what is unsaved', async () => {
    renderSection();

    fireEvent.click(screen.getAllByTestId('add-document')[0]);
    fireEvent.click(screen.getAllByTestId('add-document')[0]);

    expect(screen.getByTestId('save-documents')).toBeDisabled();

    fireEvent.click(screen.getAllByTestId('select-file')[1]);
    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave.mock.calls[0][0].documents).toHaveLength(1);
  });

  it('locks every upload widget while the save is in flight', async () => {
    let finishSave: (result: unknown) => void = () => {};
    mockSave.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSave = resolve;
        }),
    );
    renderSection();
    fireEvent.click(screen.getAllByTestId('select-file')[0]);

    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() =>
      screen
        .getAllByTestId('document-upload')
        .forEach((widget) =>
          expect(widget).toHaveAttribute('data-saving', 'true'),
        ),
    );

    await act(async () =>
      finishSave(resultOf({ savedCount: 1, failures: [] })),
    );

    screen
      .getAllByTestId('document-upload')
      .forEach((widget) =>
        expect(widget).toHaveAttribute('data-saving', 'false'),
      );
  });

  it('clears saved documents and keeps failed ones with their upload url for a retry', async () => {
    mockSave.mockImplementationOnce(
      async ({ documents }: { documents: StubEntry[] }) => ({
        savedIds: [documents[0].id],
        uploadedUrls: {
          [documents[0].files[0].id]: 'patient/saved.png',
          [documents[1].files[0].id]: 'patient/failed.png',
        },
        failures: [
          { fileName: documents[1].files[0].fileName, message: 'rejected' },
        ],
      }),
    );
    renderSection();
    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    fireEvent.click(screen.getAllByTestId('add-document')[0]);
    fireEvent.click(screen.getAllByTestId('select-file')[1]);
    const [saved, failed] = documentsOf(
      screen.getAllByTestId('document-upload')[0],
    );

    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() =>
      expect(documentsOf(screen.getAllByTestId('document-upload')[0])).toEqual([
        { ...failed, uploadedUrl: 'patient/failed.png' },
      ]),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(saved.url);
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(failed.url);
    expect(screen.getByTestId('save-documents')).toBeEnabled();
  });

  describe('when a file fails to upload', () => {
    const failUploadOf = (fileIndex: number) =>
      mockUpload.mockImplementationOnce(
        async ({ documents }: { documents: StubEntry[] }) => {
          const files = documents.flatMap((document) => document.files);
          return {
            uploadedUrls: Object.fromEntries(
              files
                .filter((_, index) => index !== fileIndex)
                .map((file) => [file.id, `patient/${file.fileName}`]),
            ),
            failures: [
              { fileName: files[fileIndex].fileName, message: 'Disk full' },
            ],
          };
        },
      );

    const addTwoDocuments = () => {
      renderSection();
      fireEvent.click(screen.getAllByTestId('select-file')[0]);
      fireEvent.click(screen.getAllByTestId('add-document')[0]);
      fireEvent.click(screen.getAllByTestId('select-file')[1]);
    };

    it('saves nothing, not even the documents that did upload', async () => {
      failUploadOf(1);
      addTwoDocuments();

      fireEvent.click(screen.getByTestId('save-documents'));

      await waitFor(() =>
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({
            type: 'error',
            message: 'Documents could not be uploaded',
          }),
        ),
      );
      expect(mockSave).not.toHaveBeenCalled();
      expect(mockRefetch).not.toHaveBeenCalled();
      expect(
        documentsOf(screen.getAllByTestId('document-upload')[0]),
      ).toHaveLength(2);
      expect(screen.getByTestId('save-documents')).toBeEnabled();
    });

    it('keeps the url of the file that uploaded, so a retry uploads only the failed one', async () => {
      failUploadOf(1);
      addTwoDocuments();

      fireEvent.click(screen.getByTestId('save-documents'));

      await waitFor(() =>
        expect(
          documentsOf(screen.getAllByTestId('document-upload')[0]).map(
            (file) => file.uploadedUrl,
          ),
        ).toEqual([expect.stringContaining('patient/'), undefined]),
      );
    });

    it('saves everything on the retry once all files upload', async () => {
      failUploadOf(1);
      addTwoDocuments();
      fireEvent.click(screen.getByTestId('save-documents'));
      await waitFor(() => expect(mockUpload).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(screen.getByTestId('save-documents')).toBeEnabled(),
      );
      mockUpload.mockImplementationOnce(
        async ({ documents }: { documents: StubEntry[] }) => ({
          uploadedUrls: Object.fromEntries(
            documents
              .flatMap((document) => document.files)
              .map((file) => [
                file.id,
                file.uploadedUrl ?? `patient/${file.fileName}`,
              ]),
          ),
          failures: [],
        }),
      );

      fireEvent.click(screen.getByTestId('save-documents'));

      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
      const saved = mockSave.mock.calls[0][0].documents as StubEntry[];
      expect(
        saved
          .flatMap((document) => document.files)
          .every((file) => !!file.uploadedUrl),
      ).toBe(true);
    });
  });

  it('releases the previews of unsaved documents when the section goes away', () => {
    const { unmount } = renderSection();
    fireEvent.click(screen.getAllByTestId('select-file')[0]);
    const [pending] = documentsOf(screen.getAllByTestId('document-upload')[0]);

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith(pending.url);
  });

  it('disables save once every pending document is saved', async () => {
    renderSection();
    fireEvent.click(screen.getAllByTestId('select-file')[0]);

    fireEvent.click(screen.getByTestId('save-documents'));

    await waitFor(() =>
      expect(screen.getByTestId('save-documents')).toBeDisabled(),
    );
  });

  describe('save notification', () => {
    const saveAll = async (...summaries: SaveSummary[]) => {
      summaries.forEach((summary) =>
        mockSave.mockResolvedValueOnce(resultOf(summary)),
      );
      renderSection();
      summaries.forEach((_, index) =>
        fireEvent.click(screen.getAllByTestId('select-file')[index]),
      );
      fireEvent.click(screen.getByTestId('save-documents'));
      await waitFor(() =>
        expect(mockSave).toHaveBeenCalledTimes(summaries.length),
      );
      await waitFor(() => expect(mockAddNotification).toHaveBeenCalled());
      return mockAddNotification.mock.calls;
    };

    it('raises a single notification for one saved document', async () => {
      const calls = await saveAll({ savedCount: 1, failures: [] });

      expect(calls).toHaveLength(1);
      expect(calls[0][0]).toEqual({
        title: 'Document saved',
        message: 'The document was saved successfully.',
        type: 'success',
        timeout: 5000,
      });
    });

    it('aggregates documents saved across visits into one notification', async () => {
      const calls = await saveAll(
        { savedCount: 2, failures: [] },
        { savedCount: 1, failures: [] },
      );

      expect(calls).toHaveLength(1);
      expect(calls[0][0]).toEqual({
        title: 'Document saved',
        message: '3 documents were saved successfully.',
        type: 'success',
        timeout: 5000,
      });
    });

    it('reports a partial save once, counting both halves', async () => {
      const calls = await saveAll(
        { savedCount: 2, failures: [] },
        {
          savedCount: 0,
          failures: [{ fileName: 'scan.png', message: 'Save rejected' }],
        },
      );

      expect(calls).toHaveLength(1);
      expect(calls[0][0]).toEqual({
        title: 'Some documents not saved',
        message:
          '2 of 3 documents saved; 1 failed. The failed documents are still listed so you can try again.',
        type: 'warning',
        timeout: 5000,
      });
    });

    it('counts the failures in one notification when nothing was saved', async () => {
      const calls = await saveAll(
        {
          savedCount: 0,
          failures: [{ fileName: 'scan.png', message: 'Save rejected' }],
        },
        {
          savedCount: 0,
          failures: [{ fileName: 'report.pdf', message: 'Save rejected' }],
        },
      );

      expect(calls).toHaveLength(1);
      expect(calls[0][0]).toEqual({
        title: 'Save failed',
        message:
          '2 files could not be saved. They are still listed so you can try again.',
        type: 'error',
        timeout: 5000,
      });
    });

    it('shows a short message, not the server text, when a single document failed', async () => {
      const calls = await saveAll({
        savedCount: 0,
        failures: [
          {
            fileName: 'scan.png',
            message:
              "Incorrect or incomplete data passed. [Could not save patient document => The image format 'jpg' is not supported. Supported formats are [png, jpeg, gif]]",
          },
        ],
      });

      expect(calls).toHaveLength(1);
      expect(calls[0][0]).toEqual({
        title: 'Save failed',
        message: 'Documents could not be uploaded',
        type: 'error',
        timeout: 5000,
      });
    });

    it('stays quiet when a save neither saved nor failed anything', async () => {
      mockSave.mockResolvedValueOnce(resultOf({ savedCount: 0, failures: [] }));
      renderSection();

      fireEvent.click(screen.getAllByTestId('select-file')[0]);
      fireEvent.click(screen.getByTestId('save-documents'));

      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
      expect(mockAddNotification).not.toHaveBeenCalled();
    });
  });

  it('passes the patient and document encounter type to the visit-documents hook', () => {
    renderSection();

    expect(mockUseVisitDocuments).toHaveBeenCalledWith('patient-uuid', [
      'doc-enc-type-uuid',
    ]);
  });

  describe('leaving with unsaved documents', () => {
    const originalLocation = window.location;

    beforeEach(() => {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: { ...originalLocation, href: 'current-page' },
      });
    });

    afterEach(() => {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    });

    const clickBackToSearch = () =>
      fireEvent.click(screen.getByTestId('back-to-search'));
    const isModalShown = () =>
      screen
        .getByTestId('unsaved-documents-modal')
        .classList.contains('is-visible');

    it('follows the back link straight away when nothing is unsaved', () => {
      renderSection();

      expect(clickBackToSearch()).toBe(true);
      expect(isModalShown()).toBe(false);
    });

    it('holds the navigation and asks first when documents are unsaved', () => {
      renderSection();
      fireEvent.click(screen.getAllByTestId('select-file')[0]);

      expect(clickBackToSearch()).toBe(false);

      expect(isModalShown()).toBe(true);
      expect(screen.getByText('Unsaved documents')).toBeInTheDocument();
      expect(
        screen.getByText(
          'You have documents that have not been saved. Leaving this page now will lose them.',
        ),
      ).toBeInTheDocument();
      expect(window.location.href).toBe('current-page');
    });

    it('stays on the page when the user chooses to stay', () => {
      renderSection();
      fireEvent.click(screen.getAllByTestId('select-file')[0]);
      clickBackToSearch();

      fireEvent.click(screen.getByText('Stay'));

      expect(isModalShown()).toBe(false);
      expect(window.location.href).toBe('current-page');
    });

    it('navigates to the search page when the user chooses to leave', () => {
      renderSection();
      fireEvent.click(screen.getAllByTestId('select-file')[0]);
      clickBackToSearch();

      fireEvent.click(screen.getByText('Leave'));

      expect(window.location.href).toBe(SEARCH_HREF);
    });

    it('does not ask a second time once the user has confirmed leaving', () => {
      renderSection();
      fireEvent.click(screen.getAllByTestId('select-file')[0]);
      clickBackToSearch();

      fireEvent.click(screen.getByText('Leave'));

      const unload = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(unload);
      expect(unload.defaultPrevented).toBe(false);
    });

    it('warns through the browser on any other exit only while documents are unsaved', () => {
      const addEventListener = jest.spyOn(window, 'addEventListener');
      const removeEventListener = jest.spyOn(window, 'removeEventListener');
      renderSection();

      expect(addEventListener).not.toHaveBeenCalledWith(
        'beforeunload',
        expect.any(Function),
      );

      fireEvent.click(screen.getAllByTestId('select-file')[0]);
      const [, confirmUnload] =
        addEventListener.mock.calls.find(([type]) => type === 'beforeunload') ??
        [];
      expect(confirmUnload).toBeDefined();

      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);

      fireEvent.click(screen.getAllByTestId('discard-file')[0]);
      expect(removeEventListener).toHaveBeenCalledWith(
        'beforeunload',
        confirmUnload,
      );

      addEventListener.mockRestore();
      removeEventListener.mockRestore();
    });
  });

  describe('deleting a document', () => {
    let user: ReturnType<typeof userEvent.setup>;

    beforeEach(() => {
      user = userEvent.setup();
    });

    const deleteButtons = () =>
      screen.queryAllByRole('button', { name: 'Delete document' });
    const deleteDialog = () =>
      screen.getByRole('dialog', { name: 'Delete document' });
    // Carbon marks a modal as open only through this class, and jsdom has no stylesheet to hide it
    const isDeleteDialogOpen = () =>
      deleteDialog().closest('.is-visible') !== null;
    const dialogButton = (name: string | RegExp) =>
      within(deleteDialog()).getByRole('button', { name });
    const confirmButton = () => dialogButton(/(Delete|Deleting…)$/);
    const openDeleteDialog = async (index = 0) =>
      user.click(deleteButtons()[index]);
    // The modal is portaled into document.body, outside the render container. The landmark rule
    // only applies to whole pages, not to a component rendered on its own.
    const axeWholePage = () =>
      axe(document.body, { rules: { region: { enabled: false } } });
    const tabTo = async (element: HTMLElement) => {
      for (
        let presses = 0;
        presses < 25 && element !== document.activeElement;
        presses++
      ) {
        await user.tab();
      }
      expect(element).toHaveFocus();
    };
    const startPendingDelete = async (index = 0) => {
      let finishDelete: () => void = () => undefined;
      mockDeleteDocumentReference.mockReturnValue(
        new Promise<void>((resolve) => {
          finishDelete = resolve;
        }),
      );
      renderSection();
      await openDeleteDialog(index);
      await user.click(confirmButton());
      await waitFor(() => expect(confirmButton()).toBeDisabled());
      return () => act(async () => finishDelete());
    };

    describe('Happy Paths', () => {
      it('shows a delete action on every document when the user has the privilege', () => {
        renderSection();

        expect(deleteButtons()).toHaveLength(3);
      });

      it('asks for confirmation before sending anything', async () => {
        renderSection();

        await openDeleteDialog();

        expect(isDeleteDialogOpen()).toBe(true);
        expect(
          screen.getByText(
            'Are you sure you want to delete? This action cannot be undone.',
          ),
        ).toBeInTheDocument();
        expect(mockDeleteDocumentReference).not.toHaveBeenCalled();
      });

      it('deletes only the chosen document, then notifies and refreshes the list', async () => {
        renderSection();
        await openDeleteDialog(1);

        await user.click(confirmButton());

        await waitFor(() => expect(mockRefetch).toHaveBeenCalledTimes(1));
        expect(mockDeleteDocumentReference).toHaveBeenCalledTimes(1);
        expect(mockDeleteDocumentReference).toHaveBeenCalledWith('doc-video');
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Document deleted',
            type: 'success',
          }),
        );
        await waitFor(() => expect(isDeleteDialogOpen()).toBe(false));
      });

      it('shows a deleting label and disables the confirm and row buttons until the request finishes', async () => {
        const finish = await startPendingDelete();

        expect(confirmButton()).toHaveTextContent('Deleting…');
        expect(isDeleteDialogOpen()).toBe(true);
        deleteButtons().forEach((button) => expect(button).toBeDisabled());
        expect(mockRefetch).not.toHaveBeenCalled();

        await finish();

        await waitFor(() => expect(isDeleteDialogOpen()).toBe(false));
        expect(mockRefetch).toHaveBeenCalledTimes(1);
        deleteButtons().forEach((button) => expect(button).toBeEnabled());
      });

      it('shows the success notification only after the list has refreshed and the dialog has closed', async () => {
        let finishRefetch: () => void = () => undefined;
        mockRefetch.mockReturnValueOnce(
          new Promise<void>((resolve) => {
            finishRefetch = resolve;
          }),
        );
        renderSection();
        await openDeleteDialog();

        await user.click(confirmButton());

        await waitFor(() => expect(mockRefetch).toHaveBeenCalledTimes(1));
        expect(confirmButton()).toHaveTextContent('Deleting…');
        expect(isDeleteDialogOpen()).toBe(true);
        expect(mockAddNotification).not.toHaveBeenCalled();

        await act(async () => finishRefetch());

        await waitFor(() => expect(isDeleteDialogOpen()).toBe(false));
        expect(mockAddNotification).toHaveBeenCalledTimes(1);
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Document deleted',
            type: 'success',
          }),
        );
      });
    });

    describe('Sad Paths', () => {
      it('hides the delete action when the user lacks the privilege', () => {
        mockHasPrivilege.mockReturnValue(false);

        renderSection();

        expect(deleteButtons()).toHaveLength(0);
        expect(screen.getByText('Prescription')).toBeInTheDocument();
      });

      it('makes no API call and keeps the document when the user cancels', async () => {
        renderSection();
        await openDeleteDialog();

        await user.click(dialogButton('Cancel'));

        expect(isDeleteDialogOpen()).toBe(false);
        expect(mockDeleteDocumentReference).not.toHaveBeenCalled();
        expect(mockRefetch).not.toHaveBeenCalled();
        expect(deleteButtons()).toHaveLength(3);
      });

      it('shows the server error and leaves the list untouched when the delete fails', async () => {
        const failure = new Error('Server error');
        mockDeleteDocumentReference.mockRejectedValue(failure);
        renderSection();
        await openDeleteDialog();

        await user.click(confirmButton());

        await waitFor(() =>
          expect(mockAddNotification).toHaveBeenCalledWith(
            expect.objectContaining({
              ...getFormattedError(failure),
              type: 'error',
            }),
          ),
        );
        expect(mockAddNotification).not.toHaveBeenCalledWith(
          expect.objectContaining({ type: 'success' }),
        );
        expect(mockRefetch).not.toHaveBeenCalled();
        await waitFor(() => expect(isDeleteDialogOpen()).toBe(false));
        expect(deleteButtons()).toHaveLength(3);
        deleteButtons().forEach((button) => expect(button).toBeEnabled());
      });

      it.each([
        ['Cancel', () => user.click(dialogButton('Cancel'))],
        ['the close button', () => user.click(dialogButton('Close'))],
        ['Esc', () => user.keyboard('{Escape}')],
      ])('ignores %s while the request is running', async (_name, dismiss) => {
        const finish = await startPendingDelete();

        await dismiss();

        expect(isDeleteDialogOpen()).toBe(true);
        expect(mockDeleteDocumentReference).toHaveBeenCalledTimes(1);

        await finish();

        await waitFor(() => expect(isDeleteDialogOpen()).toBe(false));
      });
    });

    describe('Edge Cases', () => {
      it('sends a single request when confirm is clicked twice', async () => {
        const finish = await startPendingDelete();

        await user.click(confirmButton());

        expect(mockDeleteDocumentReference).toHaveBeenCalledTimes(1);

        await finish();
      });

      it('can be cancelled with Esc before the delete is confirmed', async () => {
        renderSection();
        await openDeleteDialog();

        await user.keyboard('{Escape}');

        expect(isDeleteDialogOpen()).toBe(false);
        expect(mockDeleteDocumentReference).not.toHaveBeenCalled();
      });

      describe('across visits', () => {
        const visitGroup = (
          id: string,
          start: string,
          documents: unknown[],
        ) => ({
          visit: {
            resourceType: 'Encounter',
            id,
            period: { start, end: start },
          },
          documents,
        });
        const showVisits = (groups: unknown[]) =>
          mockUseVisitDocuments.mockReturnValue({
            visitGroups: groups,
            isLoading: false,
            refetch: mockRefetch,
          });

        it('deletes a document from an earlier visit and leaves every other document alone', async () => {
          showVisits([
            visitGroup('visit-3', '2026-06-30T09:00:00Z', [pdfDoc]),
            visitGroup('visit-2', '2026-06-20T09:00:00Z', []),
            visitGroup('visit-1', '2026-06-10T09:00:00Z', [imageDoc, videoDoc]),
          ]);
          renderSection();
          expect(deleteButtons()).toHaveLength(3);

          await openDeleteDialog(1);
          await user.click(confirmButton());

          await waitFor(() => expect(mockRefetch).toHaveBeenCalledTimes(1));
          expect(mockDeleteDocumentReference).toHaveBeenCalledTimes(1);
          expect(mockDeleteDocumentReference).toHaveBeenCalledWith('doc-image');
          await waitFor(() => expect(isDeleteDialogOpen()).toBe(false));
          expect(deleteButtons()).toHaveLength(3);
        });
      });
    });

    describe('Accessibility', () => {
      it('has no accessibility violations with the delete buttons shown', async () => {
        const { container } = renderSection();
        expect(deleteButtons()).toHaveLength(3);

        expect(await axe(container)).toHaveNoViolations();
      });

      it('has no accessibility violations when the user cannot delete', async () => {
        mockHasPrivilege.mockReturnValue(false);
        const { container } = renderSection();
        expect(deleteButtons()).toHaveLength(0);

        expect(await axe(container)).toHaveNoViolations();
      });

      it('has no accessibility violations with the delete modal open', async () => {
        renderSection();
        await openDeleteDialog();

        expect(await axeWholePage()).toHaveNoViolations();
      });

      it('has no accessibility violations while the delete is running', async () => {
        const finish = await startPendingDelete();
        expect(confirmButton()).toHaveTextContent('Deleting…');

        expect(await axeWholePage()).toHaveNoViolations();

        await finish();
      });

      it.each([
        ['Enter', '{Enter}'],
        ['Space', ' '],
      ])(
        'opens the confirmation from the keyboard with %s',
        async (_name, key) => {
          renderSection();
          const [firstDelete] = deleteButtons();
          await tabTo(firstDelete);

          await user.keyboard(key);

          expect(isDeleteDialogOpen()).toBe(true);
        },
      );

      it('moves focus into the confirmation when it opens', async () => {
        renderSection();

        await openDeleteDialog();

        await waitFor(() =>
          expect(deleteDialog()).toContainElement(
            document.activeElement as HTMLElement,
          ),
        );
      });

      it.each([
        ['Cancel', () => user.click(dialogButton('Cancel'))],
        ['the close button', () => user.click(dialogButton('Close'))],
        ['Esc', () => user.keyboard('{Escape}')],
      ])(
        'returns focus to the delete button after %s',
        async (_name, dismiss) => {
          renderSection();
          const [firstDelete] = deleteButtons();
          await user.click(firstDelete);

          await dismiss();

          await waitFor(() => expect(firstDelete).toHaveFocus());
        },
      );

      it('does not move focus to the heading on initial render', () => {
        renderSection();

        expect(
          screen.getByRole('heading', { level: 2, name: 'Documents' }),
        ).not.toHaveFocus();
      });

      it('moves focus to the section heading after a successful delete removes the row', async () => {
        renderSection();
        const [firstDelete] = deleteButtons();
        await user.click(firstDelete);
        mockRefetch.mockImplementationOnce(async () => {
          mockUseVisitDocuments.mockReturnValue({
            visitGroups: visitGroups.map((group) => ({
              ...group,
              documents: group.documents.slice(1),
            })),
            isLoading: false,
            refetch: mockRefetch,
          });
        });

        await user.click(confirmButton());

        await waitFor(() =>
          expect(
            screen.getByRole('heading', { level: 2, name: 'Documents' }),
          ).toHaveFocus(),
        );
        expect(firstDelete).not.toBeInTheDocument();
      });

      it('moves focus to the section heading after a successful delete even if the row is still shown', async () => {
        renderSection();
        await openDeleteDialog();

        await user.click(confirmButton());

        await waitFor(() =>
          expect(
            screen.getByRole('heading', { level: 2, name: 'Documents' }),
          ).toHaveFocus(),
        );
      });
    });
  });
});
