import Ajv2019 from 'ajv/dist/2019';
import { mapInpatientConfig } from '../provider';
import schema from '../schema.json';

// Mirrors how getConfig() in @bahmni/services validates the file at load time.
const validate = new Ajv2019().compile(schema);

describe('inpatient config schema', () => {
  it('BM-SHELL-18: a wrongly typed enableIPDFeature fails validation', () => {
    expect(validate({ config: { enableIPDFeature: 'yes' } })).toBe(false);
  });

  it('BM-SHELL-19: an empty config and a bare body pass (no required keys)', () => {
    expect(validate({ config: {} })).toBe(true);
    expect(validate({})).toBe(true);
  });

  it('BM-SHELL-19: the shipped ipd config shape passes, including unknown keys', () => {
    expect(
      validate({
        id: 'bahmni.adt',
        extensionPoints: [],
        contextModel: [],
        config: {
          enableIPDFeature: true,
          defaultVisitType: 'IPD',
          colorForTags: [{ name: 'Isolation', color: '#ff0000' }],
          dashboard: { conceptName: 'Adt Notes', sections: [{ a: 1 }] },
          diagnosisStatus: 'Inactive',
          somethingNew: { nested: true },
        },
      }),
    ).toBe(true);
  });
});

describe('mapInpatientConfig', () => {
  it('BM-SHELL-19: applies the legacy defaults when every optional key is absent', () => {
    expect(mapInpatientConfig({ config: {} })).toEqual({
      hideStartNewVisitPopUp: false,
      enableIPDFeature: false,
      colorForTags: [],
      wardListPrintEnabled: false,
      wardListPrintAttributes: [],
      enableAutoConvertToIPDVisit: false,
      expectedDateOfDischarge: '',
      patientForwardUrl:
        '../bedmanagement/#/patient/{{patientUuid}}/visit/{{visitUuid}}/dashboard',
    });
  });

  it('BM-SHELL-16: null and undefined data pass through', () => {
    expect(mapInpatientConfig(null)).toBeNull();
    expect(mapInpatientConfig(undefined)).toBeUndefined();
  });
});
