import { FULFILMENT_ACTION_DISPENSE } from '../../../constants/medications';
import type { MedicationInputEntry } from '../../../models/medication';
import type { EncounterContext } from '../models';
import { registerInputControl } from '../registry';
import {
  MEDICATIONS_INPUT_CONTROL_KEY,
  VACCINATIONS_INPUT_CONTROL_KEY,
} from './constants';
import MedicationRequestForm from './MedicationRequestForm';
import { MedicationRequestStoreKey } from './models';
import { getMedicationRequestStore } from './store';
import { createMedicationRequestEntries } from './utils';

const withFulfilmentActions = (
  key: MedicationRequestStoreKey,
  entries: MedicationInputEntry[],
): MedicationInputEntry[] =>
  key === VACCINATIONS_INPUT_CONTROL_KEY
    ? entries.map((entry) => ({
        ...entry,
        actions: [FULFILMENT_ACTION_DISPENSE],
      }))
    : entries;

const registerMedicationRequestControl = (
  key: MedicationRequestStoreKey,
  handledResourceTypes?: string[],
) => {
  const store = () => getMedicationRequestStore(key);
  registerInputControl({
    key,
    handledResourceTypes,
    component: MedicationRequestForm,
    reset: () => store().getState().reset(),
    validate: () => store().getState().validateAll(),
    hasData: () => store().getState().selectedMedicationRequests.length > 0,
    subscribe: (cb: () => void) => store().subscribe(cb),
    createBundleEntries: (ctx: EncounterContext) =>
      createMedicationRequestEntries({
        selectedMedicationRequests: withFulfilmentActions(
          key,
          store().getState().selectedMedicationRequests,
        ),
        encounterSubject: ctx.encounterSubject,
        encounterReference: ctx.encounterReference,
        practitionerUUID: ctx.practitionerUUID,
        statDurationInMilliseconds: ctx.statDurationInMilliseconds,
      }),
    updateItemCDSCards: (itemId: string, cards) =>
      store().getState().updateItemCDSCards(itemId, cards),
    hasCriticalCDSCards: () => store().getState().hasCriticalCDSCards(),
  });
};

registerMedicationRequestControl(MEDICATIONS_INPUT_CONTROL_KEY, [
  'MedicationRequest',
]);
registerMedicationRequestControl(VACCINATIONS_INPUT_CONTROL_KEY);

export { default } from './MedicationRequestForm';
