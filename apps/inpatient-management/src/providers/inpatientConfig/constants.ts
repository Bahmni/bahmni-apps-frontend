import { INPATIENT_CONFIG_URL } from '../../constants/app';
import { InpatientConfig } from './models';

export { INPATIENT_CONFIG_URL };

/** Legacy defaults applied when a key is absent from `config` (spec 001 section 9). */
export const INPATIENT_CONFIG_DEFAULTS: InpatientConfig = {
  wardListPrintEnabled: false,
  wardListPrintAttributes: [],
  hideStartNewVisitPopUp: false,
  enableAutoConvertToIPDVisit: false,
  patientForwardUrl:
    '../bedmanagement/#/patient/{{patientUuid}}/visit/{{visitUuid}}/dashboard',
  enableIPDFeature: false,
  expectedDateOfDischarge: '',
  colorForTags: [],
};
