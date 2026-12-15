import Ajv2019 from 'ajv/dist/2019';
import type { RawRegistrationConfig, RegistrationConfig } from '../models';
import { normalizeRegistrationConfig } from '../normalizeRegistrationConfig';
import schema from '../schema.json';
import clinicFlat from './fixtures/clinic-config.flat.json';
import clinicLegacy from './fixtures/clinic-config.legacy.json';
import standardFlat from './fixtures/standard-config.flat.json';
import standardLegacy from './fixtures/standard-config.legacy.json';

// The fixtures are the registration v2 app.json of standard-config and
// clinic-config (patientInformation + registrationForm only): `legacy` as it is
// today, and `flat` as the same configuration written in the flat
// sections + blocks format.
const validate = new Ajv2019({ strict: false }).compile(schema);

const asRaw = (config: unknown) => config as RawRegistrationConfig;

// What the registration page reads. Section names are only keys (they are not
// displayed), so the comparison uses the title and the controls of a section.
const pageView = (config: RegistrationConfig) => ({
  patientInformation: JSON.parse(JSON.stringify(config.patientInformation)),
  sections: config.registrationForm?.sections.map((section) => ({
    translationKey: section.translationKey,
    collapsible: section.collapsible,
    controls: section.controls,
  })),
});

describe.each([
  ['standard-config', standardLegacy, standardFlat],
  ['clinic-config', clinicLegacy, clinicFlat],
])(
  'migrating the %s registration config to the flat format',
  (_, legacy, flat) => {
    it('accepts the current format', () => {
      expect(validate(legacy)).toBe(true);
    });

    it('accepts the flat format', () => {
      expect(validate(flat)).toBe(true);
    });

    it('gives the page exactly the same configuration as before', () => {
      expect(pageView(normalizeRegistrationConfig(asRaw(flat)))).toEqual(
        pageView(normalizeRegistrationConfig(asRaw(legacy))),
      );
    });

    it('keeps every block of the current page (nothing disappears)', () => {
      const controlTypes = normalizeRegistrationConfig(
        asRaw(flat),
      ).registrationForm?.sections.flatMap((section) =>
        section.controls.map((control) => control.type),
      );
      const legacyTypes = legacy.registrationForm.sections.flatMap((section) =>
        section.controls.map((control) => control.type),
      );
      expect(controlTypes).toEqual(legacyTypes);
    });
  },
);
