import { createObservationBundleEntries } from '../../../services/encounterBundleService';
import { useObservationFormsStore } from '../../../stores/observationFormsStore';
import { createOrderStateErrorHandler } from '../../../utils/orderStateError';
import { registerInputControl } from '../registry';
import ObservationFormsPanel from './ObservationFormsPanel';

registerInputControl({
  key: 'observationForms',
  handledResourceTypes: ['Observation'],
  component: ObservationFormsPanel,
  reset: () => useObservationFormsStore.getState().reset(),
  validate: () => useObservationFormsStore.getState().validate(),
  hasData: () => useObservationFormsStore.getState().selectedForms.length > 0,
  subscribe: (cb) => useObservationFormsStore.subscribe(cb),
  createBundleEntries: (ctx) =>
    createObservationBundleEntries({
      observationFormsData: useObservationFormsStore
        .getState()
        .getObservationFormsData(),
      encounterSubject: ctx.encounterSubject,
      encounterReference: ctx.encounterReference,
      practitionerUUID: ctx.practitionerUUID,
    }),
  onSubmitError: createOrderStateErrorHandler(() =>
    useObservationFormsStore.getState().reset(),
  ),
});

export { default as ObservationFormsPanel } from './ObservationFormsPanel';
