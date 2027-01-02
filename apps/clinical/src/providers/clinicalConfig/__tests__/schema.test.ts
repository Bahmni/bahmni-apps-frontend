import Ajv2019 from 'ajv/dist/2019';
import schema from '../schema.json';

// Validated as a standalone fragment rather than a full config object, since
// the schema's root requires patientInformation/actions/dashboards/
// consultationPad together and printOptions is nested under each dashboard.
const printOptionSchema =
  schema.properties.dashboards.items.properties.printOptions.items;

const validate = new Ajv2019({ strict: false }).compile(printOptionSchema);

const printOption = (overrides: Record<string, unknown> = {}) => ({
  translationKey: 'PRINT_SUMMARY',
  templateId: 'summary',
  ...overrides,
});

describe('clinical config schema: dashboard printOptions', () => {
  it('accepts a minimal print option', () => {
    expect(validate(printOption())).toBe(true);
  });

  it('accepts optional privileges and category', () => {
    expect(
      validate(
        printOption({ privileges: ['app:clinical'], category: 'PRESCRIPTION' }),
      ),
    ).toBe(true);
  });

  it('accepts an optional shortcutKey', () => {
    expect(validate(printOption({ shortcutKey: 'p' }))).toBe(true);
  });

  it('rejects a shortcutKey that is not a string', () => {
    expect(validate(printOption({ shortcutKey: 1 }))).toBe(false);
  });

  it('rejects a reserved/multi-character shortcutKey like "Tab"', () => {
    expect(validate(printOption({ shortcutKey: 'Tab' }))).toBe(false);
  });

  it('rejects an empty string shortcutKey', () => {
    expect(validate(printOption({ shortcutKey: '' }))).toBe(false);
  });

  it('rejects an option without a templateId', () => {
    expect(validate({ translationKey: 'PRINT_SUMMARY' })).toBe(false);
  });

  it('rejects an option with an unknown property', () => {
    expect(
      validate(printOption({ templateUrl: '/legacy/print_local.html' })),
    ).toBe(false);
  });
});
