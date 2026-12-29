import '@bahmni/design-system/styles';

export {
  default as ConfirmationModal,
  type ConfirmationModalProps,
} from './confirmationModal/ConfirmationModal';

export { ActionModal, type ActionModalProps } from './actionModal';

// Widget Components
export { DocumentPrintButton } from './documentPrintButton';
export type { PrintOption } from './documentPrintButton';
export {
  DocumentUpload,
  createEmptyDocumentEntry,
  getDefaultDocumentType,
  isDocumentEntryEmpty,
  renderDocumentTile,
  revokeDocumentPreview,
} from './documentUpload';
export type {
  DocumentEntry,
  DocumentEntryErrors,
  DocumentUploadProps,
  DocumentTileData,
  PendingDocument,
} from './documentUpload';
export { DocumentPreview } from './documents';
export type {
  DocumentPreviewAttachment,
  DocumentPreviewProps,
} from './documents';
export { PatientDetails } from './patientDetails';
export { AllergiesTable } from './allergies';
export { AppointmentsTable } from './appointments';
export { ConditionsTable } from './conditions';
export { DiagnosesTable } from './diagnoses';
export {
  MedicationsTable,
  CANCEL_VACCINATION_INPUT_CONTROL_KEY,
} from './medications';
export { RadiologyInvestigationTable } from './radiologyInvestigation';
export { RadiologyInvestigationReport } from './radiologyInvestigationReport';
export { ObservationsRenderer } from './observationsRenderer';
export { LabInvestigationTable } from './labinvestigation';
export { SearchPatient } from './search/searchPatient';
export { VitalFlowSheet } from './vitalFlowSheet';
export { GenericServiceRequestTable } from './genericServiceRequest';
export { DispositionTable } from './disposition';
export { TaskList } from './tasks';
export { PatientProgramsTable } from './patientPrograms';
export { ImmunizationHistory } from './immunizationHistory';
export {
  ProgramDetails,
  programsQueryKeys,
  fetchProgramDetailsForFields,
  type ProgramAction,
  type ProgramDetailsViewModel,
  type ProgramField,
} from './programDetails';
export { VisitsTable } from './visits';
export { extractFormName } from './observations';

export {
  CommandPaletteProvider,
  useCommandPalette,
  type CommandPaletteContextType,
  type AnnotationSearchType,
  type NavItem,
  type PatientAction,
  type PatientActionContext,
  type PatientFieldKey,
  type PatientFieldsConfig,
  type SearchAnnotation,
  type TriggerConfig,
} from './commandPalette';

// Notification System
export {
  useNotification,
  NotificationProvider,
  NotificationServiceComponent,
} from './notification';

// Hooks
export { useDebounce } from './commandPalette/useDebounce';
export { usePatientUUID } from './hooks/usePatientUUID';
export { usePatientPhoto } from './hooks/usePatientPhoto';
export { useFormSchemaData } from './observationsRenderer/hooks/useFormSchemaData';
export { useUserPrivilege } from './userPrivileges/useUserPrivilege';
export { useHasPrivilege } from './userPrivileges/useHasPrivilege';

// User Privileges
export { UserPrivilegeProvider } from './userPrivileges/UserPrivilegeProvider';
export { CONSULTATION_PAD_PRIVILEGES } from './userPrivileges/consultationPadPrivileges';

// App Context
export { AppContextProvider } from './appContext';

// Active Practitioner
export {
  ActivePractitionerProvider,
  useActivePractitioner,
  ActivePractitionerContext,
  type ActivePractitionerContextType,
} from './activePractitioner';

// Config Provider Factories
export { createConfigProvider, createConfigHook } from './configProvider';

// Search Widgets
export {
  registerSearchWidget,
  getSearchWidget,
  clearSearchWidgetRegistry,
  type SearchWidget,
  type SearchWidgetProps,
  CommonSearchWidget,
  ApiListWidget,
  SearchExtensionPage,
  SearchExtensionTabs,
  type SearchExtensionHandler,
  type SearchExtensionHandlerProps,
  type SearchExtensionPageProps,
  type SearchExtensionTabsProps,
  SearchForm,
  ResultsTable,
  buildPayload,
  resolveRows,
  validateRows,
  buildPaginationMeta,
  type CriterionRow,
  type SearchContextConfig,
  type SearchPayload,
  type SearchResponse,
} from './search';

// Widget Registry
export {
  registerWidget,
  getWidget,
  getWidgetConfig,
  hasWidget,
  getAllWidgetTypes,
  getAllWidgetConfigs,
  resetWidgetRegistry,
  type WidgetConfig,
} from './registry';

// User Global Action
export {
  UserGlobalAction,
  UserActionProvider,
  useUserActionRegistry,
  type UserAction,
} from './userGlobalAction';

// Location
export {
  LocationContext,
  useLocation,
  LocationProvider,
  LocationSelector,
} from './location';

// Module Tiles
export {
  AppTile,
  ModuleTileGrid,
  MODULE_TILES_SKELETON_COUNT,
} from './moduleTiles';

export { deriveFormSchemaData } from './utils/Observations';

// Bed layout display controls (provisional placement, R-51 c; the host app derives the view data and ships the keys)
export { BedCell, type BedCellProps, type BedCellView } from './bedCell';
export { BedGrid, type BedGridProps } from './bedGrid';
export {
  BedList,
  listHeadingKey,
  type BedListFailure,
  type BedListProps,
  type BedListStatus,
} from './bedList';
export {
  BedToolbar,
  type BedToolbarProps,
  type BedToolbarSlots,
} from './bedToolbar';
export type {
  BedGridCell,
  BedGridRows,
  BedLayoutItem,
  BedLayoutPatient,
  BedLayoutRoom,
  BedListRow,
  BedListSort,
  BedPrintContext,
  BedStatus,
  BedViewMode,
} from './bedLayout';

// Patient queue display controls (provisional placement, R-51 c; the host app wires the data and ships the keys)
export { QueueAllSearch, type QueueAllSearchProps } from './queueAllSearch';
export {
  QueueTabLabel,
  QueueTabs,
  type QueueTabLabelProps,
  type QueueTabsProps,
  type QueueTabsTab,
} from './queueTabs';
export { QueueTile, type QueueTileProps } from './queueTile';
export { QueueTileList, type QueueTileListProps } from './queueTileList';
export type { QueueTabCount, QueueTileRow } from './queueLookup';

// ADT action display controls (provisional placement, R-51 c; the host app decides Admit and ships the keys)
export {
  ADMIT_REASON_KEYS,
  ADT_SIBLING_LABEL_KEYS,
  AdtActionButtons,
  adtTestId,
  PendingAssignmentBanner,
  type AdmitDisabledReason,
  type AdtActionButtonsProps,
  type AdtActionControls,
  type AdtActionSlot,
  type PendingAssignmentBannerProps,
} from './adtActions';
