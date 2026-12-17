import {
  dispatchAuditEvent,
  dispatchCDSSCheck,
  dispatchCDSSResults,
  dispatchConsultationSaved,
  findActiveEncounterInSession,
  getConfig,
  getEncounterByUuid,
  invokeCDSSRule,
} from '@bahmni/services';
import { useActivePractitioner, useNotification } from '@bahmni/widgets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { useClinicalAppData } from '../../../hooks/useClinicalAppData';
import { useEncounterConcepts } from '../../../hooks/useEncounterConcepts';
import { useClinicalConfig } from '../../../providers/clinicalConfig';
import { useEncounterDetailsStore } from '../../../stores/encounterDetailsStore';
import { useObservationFormsStore } from '../../../stores/observationFormsStore';
import ConsultationPad from '../index';
import { submitConsultation } from '../services';
import {
  loadEncounterInputControls,
  captureUpdatedResources,
  getActiveEntries,
} from '../utils';
import {
  makeMockEntry,
  mockEncounterConcepts,
  mockObsFormsState,
  mockRegistry,
  mockSubmitResult,
  mockUpdatedResources,
  mockCDSSServerConfig,
  mockCDSSCards,
  mockEmptyCDSSConfig,
  mockCDSSCheckEvent,
} from './__mocks__/indexMocks';

expect.extend(toHaveNoViolations);

jest.mock('@bahmni/design-system', () => ({
  ...jest.requireActual('@bahmni/design-system'),
  ActionArea: ({
    title,
    content,
    onPrimaryButtonClick,
    onSecondaryButtonClick,
    isPrimaryButtonDisabled,
    hidden,
  }: any) => (
    <div data-testid="action-area" data-hidden={String(!!hidden)}>
      <span data-testid="action-area-title">{title}</span>
      <div data-testid="action-area-content">{content}</div>
      <button
        data-testid="primary-button"
        onClick={onPrimaryButtonClick}
        disabled={isPrimaryButtonDisabled}
      >
        Done
      </button>
      <button data-testid="secondary-button" onClick={onSecondaryButtonClick}>
        Cancel
      </button>
    </div>
  ),
}));

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  dispatchAuditEvent: jest.fn(),
  dispatchConsultationSaved: jest.fn(),
  dispatchCDSSResults: jest.fn(),
  findActiveEncounterInSession: jest.fn(),
  invokeCDSSRule: jest.fn(),
  getConfig: jest.fn(),
  getEncounterByUuid: jest.fn(),
}));

jest.mock('@bahmni/widgets', () => ({
  ...jest.requireActual('@bahmni/widgets'),
  useActivePractitioner: jest.fn(),
  useHasPrivilege: jest.fn().mockReturnValue(true),
  useNotification: jest.fn(),
}));

jest.mock('../../../stores/encounterDetailsStore');
jest.mock('../../../stores/observationFormsStore');
jest.mock('../../../hooks/useClinicalAppData');
jest.mock('../../../hooks/useEncounterConcepts');
jest.mock('../../../providers/clinicalConfig');

const mockObservationFormsContainer = jest.fn(() => null);
jest.mock('../../forms/observations/ObservationFormsContainer', () => ({
  __esModule: true,
  default: (props: unknown) => mockObservationFormsContainer(props),
}));

jest.mock('../services', () => ({
  submitConsultation: jest.fn(),
}));

jest.mock('../utils', () => ({
  ...jest.requireActual('../utils'),
  loadEncounterInputControls: jest.fn(),
  getActiveEntries: jest.fn(),
  captureUpdatedResources: jest.fn(),
}));

const defaultEncounterDetailsState = {
  isEncounterDetailsFormReady: true,
  isError: false,
  setRequestedEncounterType: jest.fn(),
  setConsultationDate: jest.fn(),
  isConsultationDateReady: true,
  selectedEncounterType: { uuid: 'encounter-type-uuid' } as any,
};

const mockAddNotification = jest.fn();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
    },
  },
});

const renderComponent = (
  props: Partial<React.ComponentProps<typeof ConsultationPad>> = {},
) =>
  render(
    <QueryClientProvider client={queryClient}>
      <ConsultationPad
        encounterSessionStartContext={{
          context: { encounterType: 'Consultation' },
        }}
        onClose={jest.fn()}
        {...props}
      />
    </QueryClientProvider>,
  );

beforeEach(() => {
  queryClient.clear();

  mockRegistry.forEach((entry) => {
    (entry.validate as jest.Mock).mockReturnValue(true);
    (entry.hasData as jest.Mock).mockReturnValue(false);
    (entry.subscribe as jest.Mock).mockReturnValue(jest.fn());
  });

  jest.mocked(loadEncounterInputControls).mockReturnValue(mockRegistry);
  jest.mocked(getActiveEntries).mockReturnValue(mockRegistry as any);
  jest.mocked(captureUpdatedResources).mockReturnValue(mockUpdatedResources);
  jest.mocked(submitConsultation).mockResolvedValue(mockSubmitResult);

  jest
    .mocked(useEncounterDetailsStore)
    .mockImplementation((selector: any) =>
      selector(defaultEncounterDetailsState),
    );
  (useEncounterDetailsStore as any).getState = jest
    .fn()
    .mockReturnValue(defaultEncounterDetailsState);
  jest
    .mocked(useObservationFormsStore)
    .mockReturnValue(mockObsFormsState as any);

  jest
    .mocked(useActivePractitioner)
    .mockReturnValue({ practitioner: null } as any);
  jest
    .mocked(useNotification)
    .mockReturnValue({ addNotification: mockAddNotification } as any);
  jest.mocked(useClinicalAppData).mockReturnValue({
    episodeOfCare: [],
    patientId: 'patient-123',
    activeVisitId: 'visit-123',
    activeEpisodeId: null,
  } as any);
  jest.mocked(useEncounterConcepts).mockReturnValue({
    encounterConcepts: mockEncounterConcepts,
    loading: false,
    error: null,
    refetch: jest.fn(),
  } as any);
  jest
    .mocked(useClinicalConfig)
    .mockReturnValue({ clinicalConfig: null } as any);
});

afterEach(() => {
  jest.clearAllMocks();
});

describe('ConsultationPad', () => {
  describe('content rendering', () => {
    it('renders error state when isError is true', () => {
      jest
        .mocked(useEncounterDetailsStore)
        .mockImplementation((selector: any) =>
          selector({ ...defaultEncounterDetailsState, isError: true }),
        );

      renderComponent();

      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
      expect(
        screen.getByText(
          'An error occurred while loading the consultation pad. Please try again later.',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('allergies-divider')).not.toBeInTheDocument();
    });

    it('hides ActionArea when viewing a form', () => {
      jest.mocked(useObservationFormsStore).mockReturnValue({
        ...mockObsFormsState,
        viewingForm: { uuid: 'form-uuid', name: 'Vitals' } as any,
      } as any);

      renderComponent();

      expect(screen.getByTestId('action-area')).toHaveAttribute(
        'data-hidden',
        'true',
      );
    });

    it('forwards isActionAreaExpanded and onToggleActionAreaExpand to ObservationFormsContainer when viewing a form', () => {
      jest.mocked(useObservationFormsStore).mockReturnValue({
        ...mockObsFormsState,
        viewingForm: { uuid: 'form-uuid', name: 'Vitals' } as any,
      } as any);
      const mockOnToggleActionAreaExpand = jest.fn();

      renderComponent({
        isActionAreaExpanded: true,
        onToggleActionAreaExpand: mockOnToggleActionAreaExpand,
      });

      expect(mockObservationFormsContainer).toHaveBeenCalledWith(
        expect.objectContaining({
          isActionAreaExpanded: true,
          onToggleActionAreaExpand: mockOnToggleActionAreaExpand,
        }),
      );
    });
  });

  describe('submit button disabled states', () => {
    it.each([
      ['isError', { isError: true }, true],
      [
        'encounter form not ready',
        { isEncounterDetailsFormReady: false },
        true,
      ],
      ['no consultation data', {}, false],
    ])('is disabled when %s', (_, storeOverride, hasData) => {
      jest
        .mocked(useEncounterDetailsStore)
        .mockImplementation((selector: any) =>
          selector({ ...defaultEncounterDetailsState, ...storeOverride }),
        );
      (mockRegistry[0].hasData as jest.Mock).mockReturnValue(hasData);

      renderComponent();

      expect(screen.getByTestId('primary-button')).toBeDisabled();
    });

    it('is enabled when form is ready and has data', () => {
      (mockRegistry[0].hasData as jest.Mock).mockReturnValue(true);

      renderComponent();

      expect(screen.getByTestId('primary-button')).not.toBeDisabled();
    });
  });

  describe('resolvedEncounterType', () => {
    it('falls back to config defaultEncounterType when encounterType is not in encounterSessionStartContext', () => {
      jest.mocked(useClinicalConfig).mockReturnValue({
        clinicalConfig: {
          consultationPad: {
            inputControls: [
              {
                type: 'encounterDetails',
                metadata: { defaultEncounterType: 'OPD' },
              },
            ],
          },
        },
      } as any);

      renderComponent({ encounterSessionStartContext: {} });

      expect(
        defaultEncounterDetailsState.setRequestedEncounterType,
      ).toHaveBeenCalledWith('OPD');
    });
  });

  describe('activeEncounter wiring', () => {
    const EDIT_ENCOUNTER_UUID = 'edit-enc-uuid';

    const withViewingForm = () =>
      jest.mocked(useObservationFormsStore).mockReturnValue({
        ...mockObsFormsState,
        viewingForm: { uuid: 'form-uuid', name: 'Vitals' } as any,
      } as any);

    it('passes the resolved activeEncounter through encounterSessionStartContext', async () => {
      jest.mocked(useActivePractitioner).mockReturnValue({
        practitioner: { uuid: 'prac-uuid' },
      } as any);
      jest
        .mocked(findActiveEncounterInSession)
        .mockResolvedValue({ id: EDIT_ENCOUNTER_UUID } as any);
      jest
        .mocked(getEncounterByUuid)
        .mockResolvedValue({ id: EDIT_ENCOUNTER_UUID } as any);
      withViewingForm();

      renderComponent({
        encounterSessionStartContext: {
          context: {
            encounterType: 'Consultation',
            encounter: { resourceType: 'Encounter', id: EDIT_ENCOUNTER_UUID },
          },
          action: { type: 'update', resourceType: 'Observation' },
        },
      });

      await waitFor(() => {
        expect(mockObservationFormsContainer).toHaveBeenCalledWith(
          expect.objectContaining({
            encounterSessionStartContext: expect.objectContaining({
              activeEncounter: expect.objectContaining({
                id: EDIT_ENCOUNTER_UUID,
              }),
            }),
          }),
        );
      });
    });
  });

  describe('encounterType prop validation', () => {
    it('renders error state when specified encounterType is not defined in configuration', () => {
      renderComponent({
        encounterSessionStartContext: {
          context: { encounterType: 'UnknownType' },
        },
      });

      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });

    it('renders skeleton while encounter concepts are loading and encounterType is set in event', () => {
      jest.mocked(useEncounterConcepts).mockReturnValue({
        encounterConcepts: null,
        loading: true,
        error: null,
        refetch: jest.fn(),
      } as any);

      renderComponent({
        encounterSessionStartContext: {
          context: { encounterType: 'Consultation' },
        },
      });

      expect(screen.queryByTestId('allergies-divider')).not.toBeInTheDocument();
    });

    it.each([
      ['valid', { context: { encounterType: 'Consultation' } }],
      ['not set', {}],
    ])(
      'does not show error state when encounterType is %s',
      (_, encounterSessionStartContext) => {
        renderComponent({ encounterSessionStartContext });

        expect(
          screen.queryByText('Something went wrong'),
        ).not.toBeInTheDocument();
      },
    );
  });

  describe('lifecycle', () => {
    it('resets active entries on unmount', () => {
      const { unmount } = renderComponent();
      unmount();

      mockRegistry.forEach((entry) => expect(entry.reset).toHaveBeenCalled());
    });
  });

  describe('encounter date seeding', () => {
    it('calls setConsultationDate with activeEncounter period.start when available', async () => {
      const mockSetConsultationDate = jest.fn();
      const mockEncounterData = {
        period: { start: '2024-03-15T10:00:00.000Z' },
      } as any;
      jest
        .mocked(findActiveEncounterInSession)
        .mockClear()
        .mockResolvedValue(mockEncounterData);
      jest
        .mocked(useActivePractitioner)
        .mockClear()
        .mockReturnValue({
          practitioner: { uuid: 'practitioner-uuid' },
        } as any);
      const stateWithMocks = {
        ...defaultEncounterDetailsState,
        setConsultationDate: mockSetConsultationDate,
        selectedEncounterType: { uuid: 'encounter-type-uuid' },
      };
      jest
        .mocked(useEncounterDetailsStore)
        .mockClear()
        .mockImplementation((selector: any) => selector(stateWithMocks));
      (useEncounterDetailsStore as any).getState = jest
        .fn()
        .mockReturnValue(stateWithMocks);

      renderComponent();

      await waitFor(
        () => {
          expect(mockSetConsultationDate).toHaveBeenCalledWith(
            new Date('2024-03-15T10:00:00.000Z'),
          );
        },
        { timeout: 3000 },
      );
    });

    it('calls setConsultationDate with current date when activeEncounter has no period.start', async () => {
      const mockSetConsultationDate = jest.fn();
      jest
        .mocked(findActiveEncounterInSession)
        .mockClear()
        .mockResolvedValue(null);
      jest
        .mocked(useActivePractitioner)
        .mockClear()
        .mockReturnValue({
          practitioner: { uuid: 'practitioner-uuid' },
        } as any);
      const stateWithMocks = {
        ...defaultEncounterDetailsState,
        setConsultationDate: mockSetConsultationDate,
        selectedEncounterType: { uuid: 'encounter-type-uuid' },
      };
      jest
        .mocked(useEncounterDetailsStore)
        .mockClear()
        .mockImplementation((selector: any) => selector(stateWithMocks));
      (useEncounterDetailsStore as any).getState = jest
        .fn()
        .mockReturnValue(stateWithMocks);

      renderComponent();

      await waitFor(
        () => {
          expect(mockSetConsultationDate).toHaveBeenCalledWith(
            expect.any(Date),
          );
        },
        { timeout: 3000 },
      );
    });

    it('falls back to current date when sourceEncounter fetch fails (edit mode)', async () => {
      const mockSetConsultationDate = jest.fn();
      jest
        .mocked(findActiveEncounterInSession)
        .mockClear()
        .mockResolvedValue(null);
      jest
        .mocked(useActivePractitioner)
        .mockClear()
        .mockReturnValue({
          practitioner: { uuid: 'practitioner-uuid' },
        } as any);
      const stateWithMocks = {
        ...defaultEncounterDetailsState,
        setConsultationDate: mockSetConsultationDate,
        selectedEncounterType: { uuid: 'encounter-type-uuid' },
      };
      jest
        .mocked(useEncounterDetailsStore)
        .mockClear()
        .mockImplementation((selector: any) => selector(stateWithMocks));
      (useEncounterDetailsStore as any).getState = jest
        .fn()
        .mockReturnValue(stateWithMocks);
      jest
        .mocked(getEncounterByUuid)
        .mockClear()
        .mockRejectedValue(new Error('not found'));

      renderComponent({
        encounterSessionStartContext: {
          context: {
            encounterType: 'Consultation',
            encounter: { resourceType: 'Encounter', id: 'missing-uuid' },
          },
        },
      });

      await waitFor(
        () => {
          expect(mockSetConsultationDate).toHaveBeenCalledWith(
            expect.any(Date),
          );
        },
        { timeout: 3000 },
      );
    });

    it('seeds the fetched encounter period.start in edit mode', async () => {
      const mockSetConsultationDate = jest.fn();
      jest
        .mocked(findActiveEncounterInSession)
        .mockClear()
        .mockResolvedValue(null);
      jest
        .mocked(useActivePractitioner)
        .mockClear()
        .mockReturnValue({
          practitioner: { uuid: 'practitioner-uuid' },
        } as any);
      const stateWithMocks = {
        ...defaultEncounterDetailsState,
        setConsultationDate: mockSetConsultationDate,
        selectedEncounterType: { uuid: 'encounter-type-uuid' },
      };
      jest
        .mocked(useEncounterDetailsStore)
        .mockClear()
        .mockImplementation((selector: any) => selector(stateWithMocks));
      (useEncounterDetailsStore as any).getState = jest
        .fn()
        .mockReturnValue(stateWithMocks);
      jest
        .mocked(getEncounterByUuid)
        .mockClear()
        .mockResolvedValue({
          period: { start: '2024-03-15T10:00:00.000Z' },
        } as any);

      renderComponent({
        encounterSessionStartContext: {
          context: {
            encounterType: 'Consultation',
            encounter: { resourceType: 'Encounter', id: 'existing-uuid' },
          },
        },
      });

      await waitFor(
        () => {
          expect(mockSetConsultationDate).toHaveBeenCalledWith(
            expect.any(Date),
          );
        },
        { timeout: 3000 },
      );
    });
  });

  describe('active episode encounter scoping', () => {
    beforeEach(() => {
      jest
        .mocked(findActiveEncounterInSession)
        .mockClear()
        .mockResolvedValue(null);
      jest
        .mocked(useActivePractitioner)
        .mockClear()
        .mockReturnValue({
          practitioner: { uuid: 'practitioner-uuid' },
        } as any);
    });

    it("passes the active episode's own encounter uuids to findActiveEncounterInSession", async () => {
      jest.mocked(useClinicalAppData).mockReturnValue({
        episodeOfCare: [
          { uuid: 'eoc-1', encounterUuids: ['encounter-1', 'encounter-2'] },
        ],
        patientId: 'patient-123',
        activeVisitId: 'visit-123',
        activeEpisodeId: 'eoc-1',
      } as any);

      renderComponent();

      await waitFor(() => {
        expect(findActiveEncounterInSession).toHaveBeenCalledWith(
          'patient-123',
          'practitioner-uuid',
          undefined,
          'encounter-type-uuid',
          ['encounter-1', 'encounter-2'],
        );
      });
    });

    it('passes undefined when there is no active episode', async () => {
      jest.mocked(useClinicalAppData).mockReturnValue({
        episodeOfCare: [],
        patientId: 'patient-123',
        activeVisitId: 'visit-123',
        activeEpisodeId: null,
      } as any);

      renderComponent();

      await waitFor(() => {
        expect(findActiveEncounterInSession).toHaveBeenCalledWith(
          'patient-123',
          'practitioner-uuid',
          undefined,
          'encounter-type-uuid',
          undefined,
        );
      });
    });

    it("passes undefined when the active episode isn't in episodeOfCare", async () => {
      jest.mocked(useClinicalAppData).mockReturnValue({
        episodeOfCare: [],
        patientId: 'patient-123',
        activeVisitId: 'visit-123',
        activeEpisodeId: 'eoc-1',
      } as any);

      renderComponent();

      await waitFor(() => {
        expect(findActiveEncounterInSession).toHaveBeenCalledWith(
          'patient-123',
          'practitioner-uuid',
          undefined,
          'encounter-type-uuid',
          undefined,
        );
      });
    });
  });

  describe('cancel', () => {
    it('resets all entries and calls onClose', async () => {
      const onClose = jest.fn();

      renderComponent({ onClose });
      await userEvent.click(screen.getByTestId('secondary-button'));

      mockRegistry.forEach((entry) => expect(entry.reset).toHaveBeenCalled());
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('submit', () => {
    const enableSubmit = () => {
      (mockRegistry[0].hasData as jest.Mock).mockReturnValue(true);
    };

    it('dispatches events, shows success notification, and closes on success', async () => {
      const onClose = jest.fn();
      enableSubmit();

      renderComponent({ onClose });
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(submitConsultation).toHaveBeenCalled();
        expect(dispatchAuditEvent).toHaveBeenCalled();
        expect(dispatchConsultationSaved).toHaveBeenCalled();
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'success' }),
        );
        expect(onClose).toHaveBeenCalled();
      });
    });

    it('calls onSubmitSuccess with the submission result for entries that have data', async () => {
      enableSubmit();
      const onSubmitSuccess = jest.fn();
      const entryWithHook = {
        ...makeMockEntry('stopMedications'),
        hasData: jest.fn().mockReturnValue(true),
        onSubmitSuccess,
      };
      jest
        .mocked(getActiveEntries)
        .mockReturnValue([...mockRegistry, entryWithHook] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(onSubmitSuccess).toHaveBeenCalledTimes(1);
        expect(onSubmitSuccess).toHaveBeenCalledWith(mockSubmitResult);
      });
    });

    it('does not call onSubmitSuccess for entries without data', async () => {
      enableSubmit();
      const onSubmitSuccess = jest.fn();
      const entryWithHook = {
        ...makeMockEntry('stopMedications'),
        hasData: jest.fn().mockReturnValue(false),
        onSubmitSuccess,
      };
      jest
        .mocked(getActiveEntries)
        .mockReturnValue([...mockRegistry, entryWithHook] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(submitConsultation).toHaveBeenCalled();
      });

      expect(onSubmitSuccess).not.toHaveBeenCalled();
    });

    it('shows observation forms validation error and does not submit when observationForms entry is invalid', async () => {
      const obsEntry = mockRegistry.find((e) => e.key === 'observationForms')!;
      (obsEntry.hasData as jest.Mock).mockReturnValue(true);
      (obsEntry.validate as jest.Mock).mockReturnValue(false);
      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error' }),
      );
      expect(submitConsultation).not.toHaveBeenCalled();
    });

    it('shows critical CDSS alert and does not submit when there are critical CDS cards', async () => {
      const mockEntryWithCriticalCards = {
        ...mockRegistry[0],
        hasCriticalCDSCards: jest.fn().mockReturnValue(true),
      };
      (mockEntryWithCriticalCards.hasData as jest.Mock).mockReturnValue(true);

      jest
        .mocked(getActiveEntries)
        .mockReturnValue([mockEntryWithCriticalCards] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          title: expect.stringContaining('CDSS error'),
          message: expect.stringContaining('critical alerts'),
          timeout: 5000,
        }),
      );
      expect(submitConsultation).not.toHaveBeenCalled();
    });

    it.each([
      ['Error instance', new Error('Server error'), 'Server error'],
      [
        'non-Error rejection',
        'unexpected failure',
        'Error creating consultation bundle',
      ],
    ])(
      'shows error notification when submit fails with %s',
      async (_, rejection, expectedMessage) => {
        jest.mocked(submitConsultation).mockRejectedValue(rejection);
        enableSubmit();

        renderComponent();
        await userEvent.click(screen.getByTestId('primary-button'));

        await waitFor(() => {
          expect(mockAddNotification).toHaveBeenCalledWith(
            expect.objectContaining({
              type: 'error',
              message: expectedMessage,
            }),
          );
        });
      },
    );

    it('lets an entry handle the submit error with its own notification and skips the generic one', async () => {
      const onClose = jest.fn();
      const onSubmitError = jest.fn((_error, { closePad, showError }) => {
        showError('HANDLED_KEY');
        closePad();
        return true;
      });
      jest
        .mocked(getActiveEntries)
        .mockReturnValue([
          ...mockRegistry,
          { ...makeMockEntry('cancelOrder'), onSubmitError },
        ] as any);
      jest
        .mocked(submitConsultation)
        .mockRejectedValue(new Error('SOME_ERROR_KEY'));
      enableSubmit();

      renderComponent({ onClose });
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(onSubmitError).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'SOME_ERROR_KEY' }),
          { closePad: onClose, showError: expect.any(Function) },
        );
        expect(onClose).toHaveBeenCalled();
      });
      expect(mockAddNotification).toHaveBeenCalledTimes(1);
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error' }),
      );
    });

    it('keeps the consultation pad open when the submit fails for any other reason', async () => {
      const onClose = jest.fn();
      jest
        .mocked(submitConsultation)
        .mockRejectedValue(new Error('Server error'));
      enableSubmit();

      renderComponent({ onClose });
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalled();
      });
      expect(onClose).not.toHaveBeenCalled();
    });

    it.each([
      [
        'episodeOfCare uuids',
        () =>
          jest.mocked(useClinicalAppData).mockReturnValue({
            episodeOfCare: [{ uuid: 'eoc-1' }, { uuid: 'eoc-2' }],
            patientId: 'patient-123',
            activeVisitId: 'visit-123',
            activeEpisodeId: 'eoc-1',
          } as any),
        { episodeOfCareUuids: ['eoc-1', 'eoc-2'] },
      ],
      [
        'statDurationInMilliseconds from config',
        () =>
          jest.mocked(useClinicalConfig).mockReturnValue({
            clinicalConfig: {
              consultationPad: { statDurationInMilliseconds: 3000 },
            },
          } as any),
        { statDurationInMilliseconds: 3000 },
      ],
    ])('passes %s to submitConsultation', async (_, setup, expectedArgs) => {
      setup();
      enableSubmit();

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(submitConsultation).toHaveBeenCalledWith(
          expect.objectContaining(expectedArgs),
        );
      });
    });
  });

  describe('direct submit (onDirectSubmit)', () => {
    it('calls onDirectSubmit instead of submitConsultation when entry has onDirectSubmit', async () => {
      const onClose = jest.fn();
      const mockDirectSubmit = jest.fn().mockResolvedValue(undefined);
      const directEntry = {
        ...makeMockEntry('stopMedications'),
        hasData: jest.fn().mockReturnValue(true),
        onDirectSubmit: mockDirectSubmit,
      };

      jest.mocked(getActiveEntries).mockReturnValue([directEntry] as any);

      renderComponent({ onClose });
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockDirectSubmit).toHaveBeenCalled();
        expect(submitConsultation).not.toHaveBeenCalled();
        expect(dispatchConsultationSaved).toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
      });
    });

    it('shows success notification after direct submit completes', async () => {
      const mockDirectSubmit = jest.fn().mockResolvedValue(undefined);
      const directEntry = {
        ...makeMockEntry('stopMedications'),
        hasData: jest.fn().mockReturnValue(true),
        onDirectSubmit: mockDirectSubmit,
      };

      jest.mocked(getActiveEntries).mockReturnValue([directEntry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'success' }),
        );
      });
    });

    it('shows error and never calls direct submit when bundle submission fails in mixed scenario', async () => {
      // The bundle now runs first: a direct-submit entry (e.g. a non-coded
      // allergy saved via REST) must never be persisted when the bundle that
      // was meant to carry the rest of the consultation fails, or it's left
      // permanently orphaned with no corresponding encounter.
      const mockDirectSubmit = jest.fn().mockResolvedValue(undefined);
      const directEntry = {
        ...makeMockEntry('stopMedications'),
        hasData: jest.fn().mockReturnValue(true),
        onDirectSubmit: mockDirectSubmit,
      };
      const bundleEntry = {
        ...makeMockEntry('medication'),
        hasData: jest.fn().mockReturnValue(true),
      };

      jest
        .mocked(getActiveEntries)
        .mockReturnValue([directEntry, bundleEntry] as any);
      jest
        .mocked(submitConsultation)
        .mockRejectedValue(new Error('Bundle failed'));

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(submitConsultation).toHaveBeenCalled();
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error' }),
        );
      });
      expect(mockDirectSubmit).not.toHaveBeenCalled();
    });

    it('calls submitConsultation when mixed entries (direct + bundle)', async () => {
      const onClose = jest.fn();
      const mockDirectSubmit = jest.fn().mockResolvedValue(undefined);
      const directEntry = {
        ...makeMockEntry('stopMedications'),
        hasData: jest.fn().mockReturnValue(true),
        onDirectSubmit: mockDirectSubmit,
      };
      const bundleEntry = {
        ...makeMockEntry('medication'),
        hasData: jest.fn().mockReturnValue(true),
      };

      jest
        .mocked(getActiveEntries)
        .mockReturnValue([directEntry, bundleEntry] as any);

      renderComponent({ onClose });
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockDirectSubmit).toHaveBeenCalled();
        expect(submitConsultation).toHaveBeenCalled();
      });
    });

    it('still submits the bundle when a direct-submit entry has bundle data', async () => {
      // Allergies split their data: "other" goes through onDirectSubmit, the
      // rest must still travel in the encounter bundle.
      const mockDirectSubmit = jest.fn().mockResolvedValue(undefined);
      const splitEntry = {
        ...makeMockEntry('allergies'),
        hasData: jest.fn().mockReturnValue(true),
        hasBundleData: jest.fn().mockReturnValue(true),
        onDirectSubmit: mockDirectSubmit,
      };

      jest.mocked(getActiveEntries).mockReturnValue([splitEntry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockDirectSubmit).toHaveBeenCalled();
        expect(submitConsultation).toHaveBeenCalled();
      });
    });

    it('calls onDirectSubmit only after the bundle submission succeeds, not before', async () => {
      const callOrder: string[] = [];
      const mockDirectSubmit = jest.fn().mockImplementation(async () => {
        callOrder.push('onDirectSubmit');
      });
      jest.mocked(submitConsultation).mockImplementation(async () => {
        callOrder.push('submitConsultation');
        return mockSubmitResult;
      });
      const splitEntry = {
        ...makeMockEntry('allergies'),
        hasData: jest.fn().mockReturnValue(true),
        hasBundleData: jest.fn().mockReturnValue(true),
        onDirectSubmit: mockDirectSubmit,
      };

      jest.mocked(getActiveEntries).mockReturnValue([splitEntry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockDirectSubmit).toHaveBeenCalled();
      });
      expect(callOrder).toEqual(['submitConsultation', 'onDirectSubmit']);
    });

    it('resets bundle-only entries once the bundle succeeds but keeps the pad open and the direct-submit entry unreset when onDirectSubmit then fails, so retry cannot resubmit the bundle', async () => {
      const bundleOnlyEntry = {
        ...makeMockEntry('medication'),
        hasData: jest.fn().mockReturnValue(true),
      };
      const mockDirectSubmit = jest
        .fn()
        .mockRejectedValue(new Error('REST save failed'));
      const splitEntry = {
        ...makeMockEntry('allergies'),
        hasData: jest.fn().mockReturnValue(true),
        hasBundleData: jest.fn().mockReturnValue(true),
        onDirectSubmit: mockDirectSubmit,
      };
      const onClose = jest.fn();

      jest
        .mocked(getActiveEntries)
        .mockReturnValue([bundleOnlyEntry, splitEntry] as any);

      renderComponent({ onClose });
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error' }),
        );
      });

      // The bundle (medication) already succeeded and must never be
      // resubmitted on retry, so it's reset immediately.
      expect(bundleOnlyEntry.reset).toHaveBeenCalled();
      // The failed direct-submit entry (allergies) keeps its data so the
      // next retry attempt picks it back up instead of losing it.
      expect(splitEntry.reset).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('never calls onDirectSubmit when the bundle submission fails, so a direct-submitted allergy is never left without an encounter', async () => {
      const mockDirectSubmit = jest.fn().mockResolvedValue(undefined);
      jest
        .mocked(submitConsultation)
        .mockRejectedValue(new Error('Bundle failed'));
      const splitEntry = {
        ...makeMockEntry('allergies'),
        hasData: jest.fn().mockReturnValue(true),
        hasBundleData: jest.fn().mockReturnValue(true),
        onDirectSubmit: mockDirectSubmit,
      };

      jest.mocked(getActiveEntries).mockReturnValue([splitEntry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error' }),
        );
      });
      expect(mockDirectSubmit).not.toHaveBeenCalled();
    });

    it('skips the bundle when a direct-submit entry has no bundle data', async () => {
      const mockDirectSubmit = jest.fn().mockResolvedValue(undefined);
      const splitEntry = {
        ...makeMockEntry('allergies'),
        hasData: jest.fn().mockReturnValue(true),
        hasBundleData: jest.fn().mockReturnValue(false),
        onDirectSubmit: mockDirectSubmit,
      };

      jest.mocked(getActiveEntries).mockReturnValue([splitEntry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockDirectSubmit).toHaveBeenCalled();
      });
      expect(submitConsultation).not.toHaveBeenCalled();
    });

    it('shows error notification when onDirectSubmit throws', async () => {
      const mockDirectSubmit = jest
        .fn()
        .mockRejectedValue(new Error('Stop failed'));
      const directEntry = {
        ...makeMockEntry('stopMedications'),
        hasData: jest.fn().mockReturnValue(true),
        onDirectSubmit: mockDirectSubmit,
      };

      jest.mocked(getActiveEntries).mockReturnValue([directEntry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error' }),
        );
      });
    });
  });

  describe('consultation saved notification (BAH-5006 dashboard refresh)', () => {
    // Mirrors the allergies control: a stateful entry whose onSubmitSuccess
    // marks its coded allergies as saved, which makes hasData() false.
    const makeStatefulAllergyEntry = (
      overrides: Record<string, unknown> = {},
    ) => {
      const state = { pending: true };
      const entry = {
        ...makeMockEntry('allergies'),
        hasData: jest.fn(() => state.pending),
        onSubmitSuccess: jest.fn(() => {
          state.pending = false;
        }),
        ...overrides,
      };
      return { entry, state };
    };

    const captureFromEntries = () =>
      jest.mocked(captureUpdatedResources).mockImplementation(
        (entries: any[]) =>
          ({
            ...mockUpdatedResources,
            allergies:
              entries.find((e) => e.key === 'allergies')?.hasData() ?? false,
          }) as any,
      );

    const savedPayloads = () =>
      jest.mocked(dispatchConsultationSaved).mock.calls.map(([p]) => p);

    it('coded-only: reports allergies as updated even though onSubmitSuccess marks them saved (RC2)', async () => {
      captureFromEntries();
      const { entry } = makeStatefulAllergyEntry();
      jest.mocked(getActiveEntries).mockReturnValue([entry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(dispatchConsultationSaved).toHaveBeenCalledTimes(1);
      });
      expect(entry.onSubmitSuccess).toHaveBeenCalled();
      expect(savedPayloads()[0].updatedResources.allergies).toBe(true);
    });

    it('captures updated resources before any onSubmitSuccess callback runs', async () => {
      const order: string[] = [];
      jest.mocked(captureUpdatedResources).mockImplementation(() => {
        order.push('capture');
        return mockUpdatedResources as any;
      });
      const entry = {
        ...makeMockEntry('stopMedications'),
        hasData: jest.fn().mockReturnValue(true),
        onSubmitSuccess: jest.fn(() => {
          order.push('onSubmitSuccess');
        }),
      };
      jest.mocked(getActiveEntries).mockReturnValue([entry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(dispatchConsultationSaved).toHaveBeenCalled();
      });
      expect(order).toEqual(['capture', 'onSubmitSuccess']);
    });

    it('mixed coded + non-coded: dispatches once, only after the bundle AND the direct (REST) save have completed (RC1)', async () => {
      captureFromEntries();
      const order: string[] = [];
      jest.mocked(submitConsultation).mockImplementation(async () => {
        order.push('bundle');
        return mockSubmitResult;
      });
      jest.mocked(dispatchConsultationSaved).mockImplementation(() => {
        order.push('dispatchConsultationSaved');
      });
      const onDirectSubmit = jest.fn(async () => {
        order.push('onDirectSubmit:start');
        await new Promise((r) => setTimeout(r, 20));
        order.push('onDirectSubmit:end');
      });
      const { entry } = makeStatefulAllergyEntry({
        hasBundleData: jest.fn().mockReturnValue(true),
        onDirectSubmit,
      });
      jest.mocked(getActiveEntries).mockReturnValue([entry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(dispatchConsultationSaved).toHaveBeenCalled();
      });
      expect(order).toEqual([
        'bundle',
        'onDirectSubmit:start',
        'onDirectSubmit:end',
        'dispatchConsultationSaved',
      ]);
      expect(dispatchConsultationSaved).toHaveBeenCalledTimes(1);
      expect(savedPayloads()[0]).toEqual(
        expect.objectContaining({
          patientUUID: mockSubmitResult.patientUUID,
          updatedConcepts: mockSubmitResult.updatedConcepts,
        }),
      );
      expect(savedPayloads()[0].updatedResources.allergies).toBe(true);
    });

    it('non-coded only (direct submit only): dispatches only after onDirectSubmit completes', async () => {
      captureFromEntries();
      const order: string[] = [];
      jest.mocked(dispatchConsultationSaved).mockImplementation(() => {
        order.push('dispatchConsultationSaved');
      });
      const { entry } = makeStatefulAllergyEntry({
        hasBundleData: jest.fn().mockReturnValue(false),
        onDirectSubmit: jest.fn(async () => {
          await new Promise((r) => setTimeout(r, 20));
          order.push('onDirectSubmit');
        }),
      });
      jest.mocked(getActiveEntries).mockReturnValue([entry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(dispatchConsultationSaved).toHaveBeenCalledTimes(1);
      });
      expect(order).toEqual(['onDirectSubmit', 'dispatchConsultationSaved']);
      expect(submitConsultation).not.toHaveBeenCalled();
      expect(savedPayloads()[0].updatedResources.allergies).toBe(true);
    });

    it('partial failure (bundle ok, direct submit fails): still refreshes widgets once, after the failure, keeps the pad open', async () => {
      captureFromEntries();
      const order: string[] = [];
      jest.mocked(dispatchConsultationSaved).mockImplementation(() => {
        order.push('dispatchConsultationSaved');
      });
      const onClose = jest.fn();
      const { entry } = makeStatefulAllergyEntry({
        hasBundleData: jest.fn().mockReturnValue(true),
        onDirectSubmit: jest.fn(async () => {
          order.push('onDirectSubmit');
          throw new Error('REST save failed');
        }),
      });
      jest.mocked(getActiveEntries).mockReturnValue([entry] as any);

      renderComponent({ onClose });
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error' }),
        );
      });
      expect(order).toEqual(['onDirectSubmit', 'dispatchConsultationSaved']);
      expect(dispatchConsultationSaved).toHaveBeenCalledTimes(1);
      expect(savedPayloads()[0].updatedResources.allergies).toBe(true);
      expect(entry.reset).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('retry after a partial failure only re-runs the direct submit (no second bundle), refreshes again and closes', async () => {
      captureFromEntries();
      const onClose = jest.fn();
      const onDirectSubmit = jest
        .fn()
        .mockRejectedValueOnce(new Error('REST save failed'))
        .mockResolvedValueOnce(undefined);
      // First attempt still has coded data for the bundle; once the bundle has
      // succeeded the coded allergies are marked saved, so the retry has none.
      const hasBundleData = jest
        .fn()
        .mockReturnValueOnce(true)
        .mockReturnValue(false);
      const { entry } = makeStatefulAllergyEntry({
        hasBundleData,
        onDirectSubmit,
      });
      jest.mocked(getActiveEntries).mockReturnValue([entry] as any);
      // a still-pending non-coded allergy keeps hasData true after the bundle
      (entry.onSubmitSuccess as jest.Mock).mockImplementation(() => undefined);

      renderComponent({ onClose });
      await userEvent.click(screen.getByTestId('primary-button'));
      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error' }),
        );
      });
      expect(dispatchConsultationSaved).toHaveBeenCalledTimes(1);

      await userEvent.click(screen.getByTestId('primary-button'));
      await waitFor(() => {
        expect(onClose).toHaveBeenCalled();
      });

      expect(submitConsultation).toHaveBeenCalledTimes(1);
      expect(onDirectSubmit).toHaveBeenCalledTimes(2);
      expect(dispatchConsultationSaved).toHaveBeenCalledTimes(2);
      expect(entry.reset).toHaveBeenCalled();
    });

    it('direct-submit-only failure: still refreshes widgets and shows the error', async () => {
      captureFromEntries();
      const { entry } = makeStatefulAllergyEntry({
        hasBundleData: jest.fn().mockReturnValue(false),
        onDirectSubmit: jest.fn().mockRejectedValue(new Error('boom')),
      });
      jest.mocked(getActiveEntries).mockReturnValue([entry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error' }),
        );
      });
      expect(dispatchConsultationSaved).toHaveBeenCalledTimes(1);
      expect(entry.reset).not.toHaveBeenCalled();
    });

    it('does not dispatch when the bundle submission itself fails', async () => {
      jest
        .mocked(submitConsultation)
        .mockRejectedValue(new Error('Bundle failed'));
      const { entry } = makeStatefulAllergyEntry({
        hasBundleData: jest.fn().mockReturnValue(true),
        onDirectSubmit: jest.fn(),
      });
      jest.mocked(getActiveEntries).mockReturnValue([entry] as any);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(mockAddNotification).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error' }),
        );
      });
      expect(dispatchConsultationSaved).not.toHaveBeenCalled();
    });

    it('bundle-only submissions (medication, diagnoses, etc.) still dispatch exactly once with the submission result', async () => {
      (mockRegistry[0].hasData as jest.Mock).mockReturnValue(true);

      renderComponent();
      await userEvent.click(screen.getByTestId('primary-button'));

      await waitFor(() => {
        expect(dispatchConsultationSaved).toHaveBeenCalledTimes(1);
      });
      expect(savedPayloads()[0]).toEqual({
        patientUUID: mockSubmitResult.patientUUID,
        updatedResources: mockUpdatedResources,
        updatedConcepts: mockSubmitResult.updatedConcepts,
      });
    });
  });

  describe('direct form mode submit (onDirectModeSubmit)', () => {
    const editedForm = { uuid: 'form-uuid', name: 'Vitals' };

    const renderDirectFormMode = (onClose = jest.fn()) => {
      (mockRegistry[0].hasData as jest.Mock).mockReturnValue(true);
      jest.mocked(useObservationFormsStore).mockReturnValue({
        ...mockObsFormsState,
        viewingForm: editedForm,
      } as any);

      renderComponent({
        onClose,
        encounterSessionStartContext: {
          context: { encounterType: 'Consultation', directFormMode: true },
          action: { type: 'update', resourceType: 'Observation' },
        } as any,
      });

      return onClose;
    };

    const invokeOnDirectModeSubmit = async () => {
      const lastCall = mockObservationFormsContainer.mock.calls.at(-1) as any[];
      const { onDirectModeSubmit } = lastCall[0];
      expect(onDirectModeSubmit).toEqual(expect.any(Function));
      await act(async () => {
        await onDirectModeSubmit();
      });
    };

    it('restores the viewing form when the direct mode submit fails', async () => {
      jest
        .mocked(submitConsultation)
        .mockRejectedValue(new Error('Server error'));
      const onClose = renderDirectFormMode();

      await invokeOnDirectModeSubmit();

      expect(submitConsultation).toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      expect(mockObsFormsState.setViewingForm).toHaveBeenCalledWith(editedForm);
    });

    it('closes the pad without restoring the viewing form when the direct mode submit succeeds', async () => {
      const onClose = renderDirectFormMode();

      await invokeOnDirectModeSubmit();

      expect(submitConsultation).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
      expect(mockObsFormsState.setViewingForm).not.toHaveBeenCalled();
    });

    it('does not restore the viewing form when an entry handles the submit error and closes the pad', async () => {
      const onSubmitError = jest.fn((_error, { closePad }) => {
        closePad();
        return true;
      });
      jest
        .mocked(getActiveEntries)
        .mockReturnValue([
          ...mockRegistry,
          { ...makeMockEntry('observationForms'), onSubmitError },
        ] as any);
      jest
        .mocked(submitConsultation)
        .mockRejectedValue(new Error('ORDER_CANCELLED'));
      const onClose = renderDirectFormMode();

      await invokeOnDirectModeSubmit();

      expect(onSubmitError).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
      expect(mockObsFormsState.setViewingForm).not.toHaveBeenCalled();
    });
  });

  describe('Source encounter handling', () => {
    const encounter = {
      resourceType: 'Encounter' as const,
      id: 'enc-123',
      status: 'in-progress' as const,
    };

    beforeEach(() => {
      jest.mocked(getEncounterByUuid).mockClear();
      jest.mocked(getEncounterByUuid).mockResolvedValue(encounter as any);
    });

    it('does not fetch the encounter again for a plain Continue (encounter, no action)', async () => {
      renderComponent({
        encounterSessionStartContext: {
          context: { encounterType: 'Consultation', encounter },
        },
      });

      await waitFor(() => {
        expect(screen.getByTestId('action-area')).toBeInTheDocument();
      });
      expect(getEncounterByUuid).not.toHaveBeenCalled();
    });

    it('fetches the source encounter for an edit action', async () => {
      renderComponent({
        encounterSessionStartContext: {
          context: { encounterType: 'Consultation', encounter },
          action: {
            type: 'update',
            resources: [{ resourceType: 'MedicationRequest', id: 'm-1' }],
          },
        },
      });

      await waitFor(() => {
        expect(getEncounterByUuid).toHaveBeenCalledWith(
          'enc-123',
          expect.anything(),
        );
      });
    });
  });

  describe('Pad title derivation', () => {
    it('shows "Continue" when context.encounter is present', () => {
      renderComponent({
        encounterSessionStartContext: {
          context: {
            encounterType: 'Consultation',
            encounter: {
              resourceType: 'Encounter',
              id: 'enc-123',
              status: 'in-progress',
            },
          },
        },
      });

      expect(screen.getByTestId('action-area-title')).toHaveTextContent(
        'Continue Consultation',
      );
    });

    it('shows "New Consultation" when no context.encounter', () => {
      renderComponent({
        encounterSessionStartContext: {
          context: { encounterType: 'Consultation' },
        },
      });

      expect(screen.getByTestId('action-area-title')).toHaveTextContent(
        'New Consultation',
      );
    });

    it.each([
      [
        'edit allergy',
        { type: 'update' as const, resourceType: 'AllergyIntolerance' },
        'Edit Allergies',
      ],
      [
        'edit medication',
        { type: 'update' as const, resourceType: 'MedicationRequest' },
        'Edit Medications',
      ],
      [
        'stop medication',
        { type: 'delete' as const, resourceType: 'MedicationRequest' },
        'Stop Medication',
      ],
    ])('shows the %s title from the action', (_, action, expectedTitle) => {
      renderComponent({
        encounterSessionStartContext: {
          context: { encounterType: 'Consultation' },
          action,
        },
      });

      expect(screen.getByTestId('action-area-title')).toHaveTextContent(
        expectedTitle,
      );
    });

    it('calls getActiveEntries with context and action from structured payload', () => {
      renderComponent({
        encounterSessionStartContext: {
          context: { encounterType: 'Consultation' },
          action: {
            type: 'update',
            resources: [{ resourceType: 'AllergyIntolerance', id: 'a1' }],
          },
        },
      });

      expect(getActiveEntries).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ encounterType: 'Consultation' }),
        expect.objectContaining({ type: 'update' }),
      );
    });
  });

  describe('CDSS', () => {
    describe('configuration loading', () => {
      it.each([
        ['with valid config', mockCDSSServerConfig],
        ['with empty config', mockEmptyCDSSConfig],
        ['with error (falls back to empty)', new Error('Config error')],
      ])('loads successfully %s', async (_, configOrError) => {
        jest.mocked(getConfig).mockImplementation(() => {
          if (configOrError instanceof Error) {
            return Promise.reject(configOrError);
          }
          return Promise.resolve(configOrError);
        });

        renderComponent();

        await waitFor(() => {
          expect(screen.getByTestId('action-area')).toBeInTheDocument();
        });

        expect(mockAddNotification).not.toHaveBeenCalled();
      });
    });

    describe('event handling', () => {
      beforeEach(() => {
        jest.mocked(getConfig).mockResolvedValue(mockCDSSServerConfig);
        jest.mocked(invokeCDSSRule).mockResolvedValue(mockCDSSCards);
      });

      it('invokes CDSS rule when config is loaded and event is dispatched from inputControl', async () => {
        const mockEntryWithCDSS = {
          ...mockRegistry[0],
          key: 'medications',
          inputControlConfig: {
            cdss: [
              {
                event: 'onSelect',
                server: 'test-cdss-server',
                service: 'medication-prescribe',
              },
            ],
          },
        };

        jest.mocked(getActiveEntries).mockReturnValue([mockEntryWithCDSS]);

        renderComponent();

        await waitFor(
          () => {
            expect(screen.getByTestId('action-area')).toBeInTheDocument();
          },
          { timeout: 3000 },
        );

        act(() => {
          dispatchCDSSCheck(mockCDSSCheckEvent);
        });

        await waitFor(
          () => {
            expect(getConfig).toHaveBeenCalled();
          },
          { timeout: 5000 },
        );

        await waitFor(
          () => {
            expect(invokeCDSSRule).toHaveBeenCalledWith(
              mockCDSSServerConfig,
              expect.objectContaining({
                event: 'onSelect',
                server: 'test-cdss-server',
                service: 'medication-prescribe',
              }),
              expect.any(Object),
              expect.any(Object),
            );
          },
          { timeout: 5000 },
        );

        await waitFor(() => {
          expect(dispatchCDSSResults).toHaveBeenCalledWith({
            cards: mockCDSSCards,
            triggerItemId: 'item-123',
            controlKey: 'medications',
          });
        });
      });

      it('dispatches CDSS results event with correct data after successful rule invocation', async () => {
        const mockEntryWithCDSS = {
          ...mockRegistry[0],
          key: 'medications',
          inputControlConfig: {
            cdss: [
              {
                event: 'onSelect',
                server: 'test-cdss-server',
                service: 'medication-prescribe',
              },
            ],
          },
        };

        jest.mocked(getActiveEntries).mockReturnValue([mockEntryWithCDSS]);

        renderComponent();

        await waitFor(
          () => {
            expect(screen.getByTestId('action-area')).toBeInTheDocument();
          },
          { timeout: 3000 },
        );

        act(() => {
          dispatchCDSSCheck(mockCDSSCheckEvent);
        });

        await waitFor(
          () => {
            expect(getConfig).toHaveBeenCalled();
          },
          { timeout: 5000 },
        );

        await waitFor(
          () => {
            expect(dispatchCDSSResults).toHaveBeenCalledWith({
              cards: mockCDSSCards,
              triggerItemId: 'item-123',
              controlKey: 'medications',
            });
          },
          { timeout: 5000 },
        );
      });

      it.each([
        ['config is loading', true, mockCDSSServerConfig],
        ['config is undefined', false, undefined],
      ])('does not invoke CDSS rule when %s', async (_, isLoading, config) => {
        jest
          .mocked(getConfig)
          .mockReturnValue(
            isLoading ? new Promise(() => {}) : Promise.resolve(config),
          );

        renderComponent();

        dispatchCDSSCheck(mockCDSSCheckEvent);

        await waitFor(() => {
          expect(invokeCDSSRule).not.toHaveBeenCalled();
        });
      });

      it('does not invoke CDSS rule when no matching control is found', async () => {
        jest.mocked(getActiveEntries).mockReturnValue(mockRegistry);

        renderComponent();

        await waitFor(() => {
          expect(screen.getByTestId('action-area')).toBeInTheDocument();
        });

        act(() => {
          dispatchCDSSCheck({
            ...mockCDSSCheckEvent,
            controlKey: 'non-existent-control',
          });
        });

        await waitFor(
          () => {
            expect(getConfig).toHaveBeenCalled();
          },
          { timeout: 5000 },
        );

        await waitFor(() => {
          expect(invokeCDSSRule).not.toHaveBeenCalled();
        });
      });

      it('should not load config and hence does not invoke CDSS rule when control has no CDSS rules', async () => {
        jest.mocked(getActiveEntries).mockReturnValue(mockRegistry);

        renderComponent();

        await waitFor(() => {
          expect(screen.getByTestId('action-area')).toBeInTheDocument();
        });

        act(() => {
          dispatchCDSSCheck({
            ...mockCDSSCheckEvent,
            rules: [],
          });
        });

        await new Promise((resolve) => setTimeout(resolve, 100));

        expect(getConfig).not.toHaveBeenCalled();
        expect(invokeCDSSRule).not.toHaveBeenCalled();
      });

      it('shows error notification when CDSS rule invocation fails', async () => {
        const mockEntryWithCDSS = {
          ...mockRegistry[0],
          key: 'medications',
          inputControlConfig: {
            cdss: [
              {
                event: 'onSelect',
                server: 'test-cdss-server',
                service: 'medication-prescribe',
              },
            ],
          },
        };

        jest.mocked(getActiveEntries).mockReturnValue([mockEntryWithCDSS]);
        jest.mocked(invokeCDSSRule).mockReset();
        jest
          .mocked(invokeCDSSRule)
          .mockRejectedValue(new Error('CDSS invocation failed'));

        renderComponent();

        await waitFor(
          () => {
            expect(screen.getByTestId('action-area')).toBeInTheDocument();
          },
          { timeout: 3000 },
        );

        act(() => {
          dispatchCDSSCheck(mockCDSSCheckEvent);
        });

        await waitFor(
          () => {
            expect(getConfig).toHaveBeenCalled();
          },
          { timeout: 5000 },
        );

        await waitFor(
          () => {
            expect(invokeCDSSRule).toHaveBeenCalled();
          },
          { timeout: 5000 },
        );

        await waitFor(() => {
          expect(mockAddNotification).toHaveBeenCalledWith(
            expect.objectContaining({
              type: 'error',
              message: expect.stringContaining('medications'),
            }),
          );
        });
      });
    });
  });

  it('matches snapshot', () => {
    const { container } = renderComponent();
    expect(container).toMatchSnapshot();
  });

  it('has no accessibility violations', async () => {
    const { container } = renderComponent();
    expect(await axe(container)).toHaveNoViolations();
  });
});
