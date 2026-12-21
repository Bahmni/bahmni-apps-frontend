import type {
  AdmissionLocationLayout,
  BedStatus,
} from '../services/ward/models';

/** Status of a bed in a fresh ward layout (the bed read carries none), `null` when the bed is not in it (FR-ADMIT-012). */
export const findBedLayoutStatus = (
  layout: AdmissionLocationLayout,
  bedId: number,
): BedStatus | null =>
  layout.bedLayouts.find((item) => item.bedId === bedId)?.status ?? null;
