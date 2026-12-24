import type { BedDetails } from '../types/bed';
import type { BedStatus } from '../types/ward';

export const DISPLAY_SEPARATOR = ' - ';

/** True for a string with at least one character (an empty identifier counts as absent). */
const hasText = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.length > 0;

/** The text before the first `" - "` of a patient display such as `"IQ201 - Jane Doe"`, or `null`. */
const getIdentifierFromDisplay = (
  display: string | null | undefined,
): string | null => {
  const separatorIndex = display?.indexOf(DISPLAY_SEPARATOR) ?? -1;
  return separatorIndex > 0 && display
    ? display.slice(0, separatorIndex)
    : null;
};

/** Name part of a patient display such as `"IQ201 - Jane Doe"`; the whole display when it has no separator. */
export const getNameFromDisplay = (
  display: string | null | undefined,
): string | null => {
  if (!display) return null;
  const separatorIndex = display.indexOf(DISPLAY_SEPARATOR);
  return separatorIndex > 0
    ? display.slice(separatorIndex + DISPLAY_SEPARATOR.length)
    : display;
};

/**
 * The identifier of a patient: its own non-empty identifier, else the part of the display before `" - "`.
 * Pure: the legacy code wrote the parsed value onto the patient object (DEF-DATA-12, FR-DATA-026).
 */
export const getOccupantIdentifier = (
  patient: { identifier?: string | null; display?: string } | undefined,
): string | null => {
  const identifier = patient?.identifier;
  return hasText(identifier)
    ? identifier
    : getIdentifierFromDisplay(patient?.display);
};

/**
 * What the "already assigned to" message names: the identifier, else the legacy `display.split(" - ")[0]` of a display
 * without a separator, which the data layer maps to the name only (adtController.js:378, DEF-ADMIT-19, BM-ADMIT-27).
 */
const occupantLabel = (
  patient: BedDetails['patients'][number],
): string | null =>
  getOccupantIdentifier(patient) ??
  (hasText(patient.name) ? patient.name : null);

/**
 * Re-check of a bed immediately before assigning it (FR-DATA-035): a fresh read that is `null` (fail safe), has
 * patients, or a layout status of OCCUPIED blocks the assignment.
 */
export const isBedOccupiedForAssignment = (
  fresh: BedDetails | null,
  layoutStatus?: BedStatus | null,
): { blocked: boolean; occupantIdentifier: string | null } => {
  if (fresh === null) return { blocked: true, occupantIdentifier: null };
  if (fresh.patients.length > 0) {
    return {
      blocked: true,
      occupantIdentifier: occupantLabel(fresh.patients[0]),
    };
  }
  return { blocked: layoutStatus === 'OCCUPIED', occupantIdentifier: null };
};
