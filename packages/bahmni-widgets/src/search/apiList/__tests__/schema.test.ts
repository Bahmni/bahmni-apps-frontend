import Ajv2019 from 'ajv/dist/2019';
import schema from '../schema.json';

// getConfig compiles every widget schema with `new Ajv2019()`, so the schema
// has to compile and validate under exactly that setup.
const validate = new Ajv2019().compile(schema);

const myPatients = {
  view: 'table',
  url: '/openmrs/ws/rest/v1/bahmnicore/sql',
  params: {
    q: 'emrapi.sqlSearch.activePatientsByProvider',
    v: 'full',
    location_uuid: '{locationUuid}',
    provider_uuid: '{providerUuid}',
  },
  requires: ['locationUuid', 'providerUuid'],
  pageSize: 10,
  refreshTime: 30,
  resultFields: [
    {
      translationKey: 'PATIENT_QUEUE_COLUMN_NAME',
      expression: 'name',
      action: 'openPatient',
    },
    {
      translationKey: 'PATIENT_QUEUE_COLUMN_IDENTIFIER',
      expression: 'identifier',
    },
  ],
  actions: [
    {
      key: 'openPatient',
      type: 'navigate',
      requiredPrivileges: ['app:clinical'],
      navigationURL: '/clinical/{uuid}',
    },
  ],
};

describe('apiList config schema', () => {
  it('compiles with the validator used by getConfig', () => {
    expect(() => new Ajv2019().compile(schema)).not.toThrow();
  });

  it('accepts a queue config', () => {
    expect(validate(myPatients)).toBe(true);
  });

  it('accepts the optional search settings', () => {
    expect(
      validate({
        ...myPatients,
        searchColumns: ['identifier', 'name', 'extraIdentifierVal'],
        searchPlaceholder: 'CUSTOM_PLACEHOLDER',
      }),
    ).toBe(true);
  });

  it('accepts a photo field and rejects an unknown field type', () => {
    const photo = {
      translationKey: 'PATIENT_QUEUE_COLUMN_IMAGE',
      expression: '"/openmrs/ws/rest/v1/patientImage?patientUuid=" & uuid',
      type: 'image',
    };
    expect(
      validate({
        ...myPatients,
        resultFields: [photo, ...myPatients.resultFields],
      }),
    ).toBe(true);
    expect(
      validate({
        ...myPatients,
        resultFields: [
          { ...photo, type: 'avatar' },
          ...myPatients.resultFields,
        ],
      }),
    ).toBe(false);
  });

  it.each(['url', 'resultFields'])('requires %s', (key) => {
    const { [key as keyof typeof myPatients]: _removed, ...rest } = myPatients;
    expect(validate(rest)).toBe(false);
  });

  it('does not require a page size', () => {
    const { pageSize: _pageSize, ...withoutPageSize } = myPatients;
    expect(validate(withoutPageSize)).toBe(true);
  });

  it('rejects a page size below 1', () => {
    expect(validate({ ...myPatients, pageSize: 0 })).toBe(false);
  });

  it.each(['tile', 'custom'])(
    'rejects the %s view, only table is supported',
    (view) => {
      expect(validate({ ...myPatients, view })).toBe(false);
    },
  );

  it('rejects an unknown top-level key', () => {
    expect(validate({ ...myPatients, method: 'POST' })).toBe(false);
  });

  it('rejects a url that is not a path on this server', () => {
    expect(validate({ ...myPatients, url: '//example.org/api' })).toBe(false);
    expect(validate({ ...myPatients, url: 'https://example.org/api' })).toBe(
      false,
    );
  });

  it('rejects an unknown required value', () => {
    expect(validate({ ...myPatients, requires: ['visitUuid'] })).toBe(false);
  });

  it('accepts a list of optional placeholders and rejects an unknown or empty one', () => {
    expect(validate({ ...myPatients, optional: ['providerUuid'] })).toBe(true);
    expect(validate({ ...myPatients, optional: ['visitUuid'] })).toBe(false);
    expect(validate({ ...myPatients, optional: [] })).toBe(false);
  });

  it('rejects a result field without an expression', () => {
    expect(
      validate({
        ...myPatients,
        resultFields: [{ translationKey: 'PATIENT_QUEUE_COLUMN_NAME' }],
      }),
    ).toBe(false);
  });
});
