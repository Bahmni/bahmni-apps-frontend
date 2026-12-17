import Ajv2019 from 'ajv/dist/2019';
import schema from '../schema.json';

// Mirrors how getConfig() in @bahmni/services validates the registration
// config at load time. strict is off only to keep the pre-existing
// strictTypes warnings for the extensions block out of the test output; it does
// not change what validates.
const validate = new Ajv2019({ strict: false }).compile(schema);

const printOption = (overrides: Record<string, unknown> = {}) => ({
  translationKey: 'REGISTRATION_PRINT_REGISTRATION_CARD',
  templateId: 'REG_CARD_V1',
  ...overrides,
});

const isValid = (printOptions: unknown) => validate({ printOptions });

describe('registration config schema: printOptions', () => {
  it('accepts a config without printOptions', () => {
    expect(validate({})).toBe(true);
  });

  it('accepts an empty printOptions list', () => {
    expect(isValid([])).toBe(true);
  });

  it('accepts exactly one option', () => {
    expect(isValid([printOption()])).toBe(true);
  });

  it('accepts more than one option', () => {
    expect(
      isValid([
        printOption(),
        printOption({ translationKey: 'PRINT_B', templateId: 'B' }),
        printOption({ translationKey: 'PRINT_C', templateId: 'C' }),
      ]),
    ).toBe(true);
  });

  it('accepts optional privileges and category', () => {
    expect(
      isValid([
        printOption({
          privileges: ['app:registration'],
          category: 'PRESCRIPTION',
        }),
      ]),
    ).toBe(true);
  });

  it('accepts an empty privileges list', () => {
    expect(isValid([printOption({ privileges: [] })])).toBe(true);
  });

  it('rejects an option without a templateId', () => {
    expect(isValid([{ translationKey: 'REGISTRATION_PRINT_X' }])).toBe(false);
  });

  it('rejects an option without a translationKey', () => {
    expect(isValid([{ templateId: 'REG_CARD_V1' }])).toBe(false);
  });

  it('rejects an option with an unknown property', () => {
    expect(
      isValid([printOption({ templateUrl: '/legacy/print_local.html' })]),
    ).toBe(false);
  });

  it('rejects privileges that are not an array of strings', () => {
    expect(isValid([printOption({ privileges: 'app:registration' })])).toBe(
      false,
    );
    expect(isValid([printOption({ privileges: [1] })])).toBe(false);
  });

  it('rejects printOptions that is not an array', () => {
    expect(isValid(printOption())).toBe(false);
  });
});

describe('registration config schema: registrationForm', () => {
  const flatForm = (overrides: Record<string, unknown> = {}) => ({
    sections: [
      { id: 'basic', label: 'REGISTRATION_SECTION_BASIC_INFO' },
      { id: 'contact', label: 'REGISTRATION_SECTION_CONTACT_DETAILS' },
    ],
    blocks: [
      {
        type: 'profile',
        section: 'basic',
        attributes: [
          { name: 'firstName', required: true, shown: true },
          { name: 'middleName', required: false, shown: true },
        ],
      },
      {
        type: 'contactInfo',
        section: 'contact',
        label: 'REGISTRATION_CONTACT_INFORMATION_TITLE',
        attributes: [
          {
            name: 'phoneNumber',
            label: 'REGISTRATION_PHONE_NUMBER',
            required: true,
            shown: true,
          },
        ],
      },
      { type: 'address', section: 'contact' },
    ],
    ...overrides,
  });

  const validForm = (registrationForm: unknown) =>
    validate({ registrationForm });

  it('compiles in strict mode, the way getConfig() compiles it', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(() => new Ajv2019().compile(schema)).not.toThrow();
    } finally {
      warn.mockRestore();
    }
  });

  it('accepts the sections and blocks structure', () => {
    expect(validForm(flatForm())).toBe(true);
  });

  it('rejects the old sections with name and controls', () => {
    expect(
      validForm({
        sections: [
          {
            name: 'Contact Information',
            translationKey: 'REGISTRATION_SECTION_CONTACT_DETAILS',
            controls: [{ type: 'contactInfo' }],
          },
        ],
        blocks: [],
      }),
    ).toBe(false);
  });

  it('rejects a registrationForm without blocks', () => {
    expect(validForm({ sections: [{ id: 'one', label: 'ONE' }] })).toBe(false);
  });

  it('accepts a section without blocks', () => {
    expect(
      validForm({ sections: [{ id: 'one', label: 'ONE' }], blocks: [] }),
    ).toBe(true);
  });

  it('rejects a section without an id', () => {
    expect(validForm({ sections: [{ label: 'ONE' }], blocks: [] })).toBe(false);
  });

  it('rejects a section without a label', () => {
    expect(validForm({ sections: [{ id: 'one' }], blocks: [] })).toBe(false);
  });

  it('rejects a block with an unknown type', () => {
    expect(
      validForm(
        flatForm({ blocks: [{ type: 'vaccination', section: 'basic' }] }),
      ),
    ).toBe(false);
  });

  it('rejects a block without a section', () => {
    expect(validForm(flatForm({ blocks: [{ type: 'address' }] }))).toBe(false);
  });

  it('rejects an attribute without a name', () => {
    expect(
      validForm(
        flatForm({
          blocks: [
            {
              type: 'contactInfo',
              section: 'contact',
              attributes: [{ required: true }],
            },
          ],
        }),
      ),
    ).toBe(false);
  });

  it('rejects an unknown key on an attribute', () => {
    expect(
      validForm(
        flatForm({
          blocks: [
            {
              type: 'contactInfo',
              section: 'contact',
              attributes: [
                { name: 'phoneNumber', shown: true, requierd: true },
              ],
            },
          ],
        }),
      ),
    ).toBe(false);
  });

  it('rejects required that is not a boolean', () => {
    expect(
      validForm(
        flatForm({
          blocks: [
            {
              type: 'contactInfo',
              section: 'contact',
              attributes: [
                { name: 'phoneNumber', required: 'yes', shown: true },
              ],
            },
          ],
        }),
      ),
    ).toBe(false);
  });

  it('rejects shown that is not a boolean', () => {
    expect(
      validForm(
        flatForm({
          blocks: [
            {
              type: 'profile',
              section: 'basic',
              attributes: [{ name: 'middleName', shown: 'no' }],
            },
          ],
        }),
      ),
    ).toBe(false);
  });

  it('rejects an attribute without shown', () => {
    expect(
      validForm(
        flatForm({
          blocks: [
            {
              type: 'contactInfo',
              section: 'contact',
              attributes: [{ name: 'phoneNumber', required: true }],
            },
          ],
        }),
      ),
    ).toBe(false);
  });

  it.each(['firstName', 'gender', 'dateOfBirth'])(
    'rejects shown: false on %s, which is always visible',
    (name) => {
      expect(
        validForm(
          flatForm({
            blocks: [
              {
                type: 'profile',
                section: 'basic',
                attributes: [{ name, shown: false }],
              },
            ],
          }),
        ),
      ).toBe(false);
    },
  );

  it.each(['middleName', 'lastName'])('accepts shown: false on %s', (name) => {
    expect(
      validForm(
        flatForm({
          blocks: [
            {
              type: 'profile',
              section: 'basic',
              attributes: [{ name, shown: false }],
            },
          ],
        }),
      ),
    ).toBe(true);
  });

  it('accepts shown: false on a contact info attribute', () => {
    expect(
      validForm(
        flatForm({
          blocks: [
            {
              type: 'contactInfo',
              section: 'contact',
              attributes: [{ name: 'alternatePhoneNumber', shown: false }],
            },
          ],
        }),
      ),
    ).toBe(true);
  });

  it('rejects a profile attribute that is not a profile field', () => {
    expect(
      validForm(
        flatForm({
          blocks: [
            {
              type: 'profile',
              section: 'basic',
              attributes: [{ name: 'phoneNumber', shown: true }],
            },
          ],
        }),
      ),
    ).toBe(false);
  });

  it('accepts any attribute name on a contact info block', () => {
    expect(
      validForm(
        flatForm({
          blocks: [
            {
              type: 'contactInfo',
              section: 'contact',
              attributes: [{ name: 'someCustomPersonAttribute', shown: true }],
            },
          ],
        }),
      ),
    ).toBe(true);
  });

  it.each(['dateOfBirthEstimated', 'birthTime', 'patientIdEnteredManually'])(
    'accepts the profile form option %s',
    (name) => {
      expect(
        validForm(
          flatForm({
            blocks: [
              {
                type: 'profile',
                section: 'basic',
                attributes: [{ name, shown: false }],
              },
            ],
          }),
        ),
      ).toBe(true);
    },
  );
});

describe('registration config schema: patientInformation', () => {
  it('accepts the address hierarchy and the patient photo settings', () => {
    expect(
      validate({
        patientInformation: {
          addressHierarchy: {
            showAddressFieldsTopDown: false,
            strictAutocompleteFromLevel: 'postalCode',
          },
          patientPhoto: { widthPx: 300, heightPx: 400 },
        },
      }),
    ).toBe(true);
  });
});
