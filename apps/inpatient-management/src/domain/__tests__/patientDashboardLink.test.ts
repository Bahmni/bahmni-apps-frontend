import { INPATIENT_CONFIG_DEFAULTS } from '../../providers/inpatientConfig/constants';
import { buildPatientDashboardLink } from '../patientDashboardLink';

const ORIGIN = 'https://h';
const DEFAULT_URL = INPATIENT_CONFIG_DEFAULTS.patientForwardUrl;

const openHref = (
  patientForwardUrl: string,
  patientUuid = 'p',
  visitUuid = 'v',
) => {
  const target = buildPatientDashboardLink(
    patientForwardUrl,
    patientUuid,
    visitUuid,
    ORIGIN,
  );
  return target.kind === 'open' ? target.href : target;
};

describe('buildPatientDashboardLink', () => {
  it('BM-LINK-11: the configured default resolves to the legacy dashboard of the patient and the visit', () => {
    expect(openHref(DEFAULT_URL)).toBe(
      'https://h/bahmni/bedmanagement/#/patient/p/visit/v/dashboard',
    );
  });

  it('DEF-LINK-04, BM-LINK-13: a relative configured url resolves against the legacy app, not the React route', () => {
    expect(
      openHref('../adt/#/patient/{{patientUuid}}/visit/{{visitUuid}}/'),
    ).toBe('https://h/bahmni/adt/#/patient/p/visit/v/');
  });

  it('DEF-LINK-03, BM-LINK-14: a hostile value is refused as unsafe, never opened (the scheme and origin rules are the utility test)', () => {
    expect(openHref('javascript:void(0)')).toEqual({
      kind: 'refused',
      reason: 'unsafe-url',
    });
  });

  it('DEF-LINK-03, BM-LINK-15: a token the caller does not supply is refused, never left as the text undefined', () => {
    expect(
      openHref('/bahmni/adt/#/encounter/{{encounterUuid}}/{{patientUuid}}'),
    ).toEqual({ kind: 'refused', reason: 'unresolved-token' });
  });

  it('BM-LINK-04: no visit at the visit location is refused instead of building the malformed visit// path', () => {
    expect(openHref(DEFAULT_URL, 'p', '')).toEqual({
      kind: 'refused',
      reason: 'no-active-visit',
    });
  });

  it('BM-LINK-08: an empty patient uuid is refused before any url work', () => {
    expect(buildPatientDashboardLink(DEFAULT_URL, '', 'v', ORIGIN)).toEqual({
      kind: 'refused',
      reason: 'missing-patient',
    });
  });
});
