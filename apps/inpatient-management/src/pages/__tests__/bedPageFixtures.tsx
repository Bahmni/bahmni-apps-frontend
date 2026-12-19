import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import i18n from 'i18next';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import esTranslations from '../../../public/locales/locale_es.json';
import { BAHMNI_INPATIENT_MANAGEMENT_NAMESPACE } from '../../constants/app';
import { layoutItem } from '../../domain/__tests__/factories';
import { buildBedGrid } from '../../domain/bedGrid';
import { BedViewModeProvider } from '../../providers/bedViewMode';
import { InpatientConfigContext } from '../../providers/inpatientConfig/context';
import type {
  InpatientConfig,
  InpatientConfigContextType,
} from '../../providers/inpatientConfig/models';
import type { PatientRef } from '../../services/bed';
import type { BedGrid, BedLayoutItem } from '../../services/ward';
import type { TableRow } from '../../services/wardList/models';

/** A patient reference as the layout maps it (identifier may be absent). */
export const patientRef = (
  uuid: string,
  overrides: Partial<PatientRef> = {},
): PatientRef => ({
  uuid,
  identifier: `ID-${uuid}`,
  name: `Name ${uuid}`,
  gender: 'F',
  age: 30,
  ...overrides,
});

export const availableBed = (
  bedId: number,
  overrides: Partial<BedLayoutItem> = {},
): BedLayoutItem =>
  layoutItem({
    bedId,
    bedUuid: `bed-uuid-${bedId}`,
    bedNumber: `G${bedId}`,
    columnNumber: bedId,
    status: 'AVAILABLE',
    ...overrides,
  });

export const occupiedBed = (
  bedId: number,
  patient: PatientRef | null,
  overrides: Partial<BedLayoutItem> = {},
): BedLayoutItem =>
  availableBed(bedId, {
    status: 'OCCUPIED',
    patient,
    occupantCount: patient ? 1 : 0,
    ...overrides,
  });

export const tagMap = (name: string, id = 1) => ({
  uuid: `tag-map-${id}`,
  bedTag: { id, uuid: `tag-${id}`, name },
});

/** Beds G1..G5 in one row; G2 is occupied by `ABC200002` (LIVE room of the legacy screenshots). */
export const roomBeds = (): BedLayoutItem[] => [
  availableBed(1),
  occupiedBed(2, patientRef('P2', { identifier: 'ABC200002' })),
  availableBed(3),
  availableBed(4),
  availableBed(5),
];

export const gridOf = (beds: BedLayoutItem[]): BedGrid => buildBedGrid(beds);

export const inpatientConfig = (
  overrides: Partial<InpatientConfig> = {},
): InpatientConfig => ({
  wardListPrintEnabled: false,
  wardListPrintAttributes: [],
  hideStartNewVisitPopUp: false,
  enableAutoConvertToIPDVisit: false,
  patientForwardUrl: '',
  enableIPDFeature: false,
  expectedDateOfDischarge: '',
  colorForTags: [],
  ...overrides,
});

export const ConfigProvider = ({
  config,
  children,
}: {
  config: InpatientConfig | null;
  children: ReactNode;
}) => {
  const value: InpatientConfigContextType = {
    inpatientConfig: config,
    isLoading: false,
    error: null,
  };
  return (
    <InpatientConfigContext.Provider value={value}>
      {children}
    </InpatientConfigContext.Provider>
  );
};

interface RenderOptions {
  route?: string;
  config?: Partial<InpatientConfig>;
}

/** Renders `ui` with a fresh query client (`retry: false`), router, view-mode provider and config. */
export const renderWithProviders = (
  ui: ReactNode,
  { route = '/', config }: RenderOptions = {},
): RenderResult & { client: QueryClient } => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <ConfigProvider config={inpatientConfig(config)}>
        <MemoryRouter initialEntries={[route]}>
          <BedViewModeProvider>{ui}</BedViewModeProvider>
        </MemoryRouter>
      </ConfigProvider>
    </QueryClientProvider>,
  );
  return { ...view, client };
};

/** Switches the test i18n instance to Spanish (and back with `'en'`). */
export const setTestLanguage = async (language: 'en' | 'es'): Promise<void> => {
  if (language === 'es') {
    i18n.addResourceBundle(
      'es',
      BAHMNI_INPATIENT_MANAGEMENT_NAMESPACE,
      esTranslations,
      true,
      true,
    );
  }
  await i18n.changeLanguage(language);
};

/** The 16 columns the LIVE demo SQL handler returned (spec 004 E13). */
export const LIVE_HEADINGS = [
  'Bed',
  'Name',
  'Id',
  'Gender',
  'Age',
  'Admission By',
  'Admission Time',
  'ADT Notes',
  'Disposition By',
  'Disposition Time',
  'Diagnosis',
  'Diagnosis Certainty',
  'Diagnosis Order',
  'Diagnosis Status',
  'Diagnosis Provider',
  'Diagnosis Datetime',
];

/** One admitted patient as the LIVE SQL handler returns it (raw values, nulls for missing diagnosis data). */
export const liveRow = (overrides: TableRow = {}): TableRow => ({
  Bed: 'G2',
  Name: 'Jane Doe',
  Id: 'ABC200002',
  Gender: 'F',
  Age: 30,
  'Admission By': 'Super Man',
  'Admission Time': '18 Dec 26 05:44 AM',
  'ADT Notes': 'Admitted',
  'Disposition By': null,
  'Disposition Time': null,
  Diagnosis: null,
  'Diagnosis Certainty': null,
  'Diagnosis Order': null,
  'Diagnosis Status': null,
  'Diagnosis Provider': null,
  'Diagnosis Datetime': null,
  ...overrides,
});
