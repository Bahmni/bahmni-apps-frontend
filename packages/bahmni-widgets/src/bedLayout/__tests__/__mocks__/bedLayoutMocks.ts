import i18n from 'i18next';
import type { BedCellView } from '../../../bedCell/models';
import type {
  BedGridRows,
  BedLayoutItem,
  BedLayoutPatient,
} from '../../models';

/** The English texts the host app ships for these widgets (the widgets only look the keys up). */
export const BED_TEXTS: Record<string, string> = {
  INPATIENT_BED_GRID_ARIA: 'Beds in {{room}}',
  INPATIENT_BED_GRID_EMPTY: 'This room has no beds.',
  INPATIENT_BED_LIST_ARIA: 'Patients in {{room}}',
  INPATIENT_BED_LIST_EMPTY: 'There are no patients in this room.',
  INPATIENT_BED_LIST_UNAVAILABLE: 'The list view is not configured.',
  INPATIENT_BED_VIEW_TO_LIST: 'Switch to list view',
  INPATIENT_BED_VIEW_TO_GRID: 'Switch to grid view',
  INPATIENT_DATA_RETRY: 'Retry',
  INPATIENT_DATA_ERROR_SERVER: 'The server could not complete the request.',
  INPATIENT_LIST_HEADING_BED: 'Bed',
  INPATIENT_LIST_HEADING_NAME: 'Name',
};

export const addBedTexts = (): void => {
  i18n.addResourceBundle('en', 'translation', BED_TEXTS, true, true);
};

export const bedPatient = (
  uuid: string,
  overrides: Partial<BedLayoutPatient> = {},
): BedLayoutPatient => ({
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
): BedLayoutItem => ({
  rowNumber: 1,
  columnNumber: bedId,
  bedId,
  bedUuid: `bed-uuid-${bedId}`,
  bedNumber: `G${bedId}`,
  status: 'AVAILABLE',
  roomName: 'Room-1',
  bedTypeName: null,
  bedTagMaps: [],
  patient: null,
  occupantCount: 0,
  ...overrides,
});

export const occupiedBed = (
  bedId: number,
  patient: BedLayoutPatient | null,
  overrides: Partial<BedLayoutItem> = {},
): BedLayoutItem =>
  availableBed(bedId, {
    status: 'OCCUPIED',
    patient,
    occupantCount: patient ? 1 : 0,
    ...overrides,
  });

/** What the host app derives for a bed: status text, accessible name and tag colour. */
export const viewOf = (
  bed: BedLayoutItem,
  isCurrent = false,
  overrides: Partial<BedCellView> = {},
): BedCellView => {
  const isOccupied = bed.status === 'OCCUPIED';
  const bedNumber = bed.bedNumber ?? '';
  const statusText = isOccupied
    ? (bed.patient?.identifier ?? 'Occupied')
    : 'Available';
  return {
    isOccupied,
    isConflict: bed.occupantCount > 1,
    bedNumber,
    statusText,
    accessibleName: `Bed ${bedNumber}, ${isOccupied ? 'occupied' : 'available'}${isCurrent ? '. Current bed' : ''}`,
    tagColor: null,
    hasTagFill: false,
    tone: 'dark',
    ...overrides,
  };
};

/** Rectangular grid of the beds by row and column; coordinates without a bed are empty cells. */
export const gridOf = (beds: BedLayoutItem[]): BedGridRows => {
  const rows = Math.max(1, ...beds.map((bed) => bed.rowNumber));
  const columns = Math.max(1, ...beds.map((bed) => bed.columnNumber));
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: columns }, (__, c) => {
      const bed =
        beds.find(
          (item) => item.rowNumber === r + 1 && item.columnNumber === c + 1,
        ) ?? null;
      return {
        rowNumber: r + 1,
        columnNumber: c + 1,
        isEmpty: bed === null,
        isAvailable: bed?.status === 'AVAILABLE',
        bed,
      };
    }),
  );
};
