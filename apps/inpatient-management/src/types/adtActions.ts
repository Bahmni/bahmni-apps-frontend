import type {
  AdmitDisabledReason,
  AdtActionControls,
  AdtActionSlot,
} from '@bahmni/widgets';

/** Shapes of the shared ADT action widgets (defined in `@bahmni/widgets`, aliased here for the app). */
export type { AdtActionControls, AdtActionSlot };

/** The single explanation shown for a disabled Admit button (FR-ADMIT-035). */
export type AdmitReason = AdmitDisabledReason;
