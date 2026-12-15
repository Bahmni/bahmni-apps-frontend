import type { RawRegistrationConfig } from '../models';
import { normalizeRegistrationConfig } from '../normalizeRegistrationConfig';

// The registrationForm object proposed for BAH-4506, written exactly as it
// would appear in app.json.
const flatRegistrationForm = {
  sections: [
    { id: 'basic', label: 'REGISTRATION_SECTION_BASIC_INFO' },
    { id: 'address', label: 'REGISTRATION_SECTION_ADDRESS_DETAILS' },
    { id: 'contact', label: 'REGISTRATION_SECTION_CONTACT_DETAILS' },
    { id: 'additional', label: 'REGISTRATION_SECTION_ADDITIONAL_INFO' },
    { id: 'identifiers', label: 'REGISTRATION_SECTION_IDENTIFIERS' },
    { id: 'relations', label: 'REGISTRATION_SECTION_RELATIONSHIPS' },
  ],
  blocks: [
    {
      type: 'profile',
      section: 'basic',
      attributes: [
        { name: 'firstName', required: true, shown: true },
        { name: 'middleName', required: false, shown: true },
        { name: 'lastName', required: true, shown: true },
        { name: 'gender', required: true, shown: true },
        { name: 'dateOfBirth', required: true, shown: true },
      ],
    },
    { type: 'address', section: 'address' },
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
        {
          name: 'alternatePhoneNumber',
          label: 'REGISTRATION_ALTERNATE_PHONE_NUMBER',
          shown: true,
        },
      ],
    },
    { type: 'additionalIdentifiers', section: 'identifiers' },
    { type: 'relationships', section: 'relations' },
  ],
};

const legacyConfig: RawRegistrationConfig = {
  patientInformation: {
    showMiddleName: true,
    showLastName: true,
    isFirstNameMandatory: true,
    isMiddleNameMandatory: false,
    isGenderMandatory: true,
    isDateOfBirthMandatory: true,
    isLastNameMandatory: true,
    contactInformation: {
      translationKey: 'REGISTRATION_CONTACT_INFORMATION_TITLE',
      attributes: [
        {
          field: 'phoneNumber',
          translationKey: 'REGISTRATION_PHONE_NUMBER',
          required: true,
        },
      ],
    },
  },
  registrationForm: {
    sections: [
      {
        name: 'Contact Information',
        translationKey: 'REGISTRATION_SECTION_CONTACT_DETAILS',
        controls: [{ type: 'contactInfo' }],
      },
    ],
  },
};

describe('normalizeRegistrationConfig', () => {
  describe('legacy format', () => {
    it('returns a legacy config unchanged', () => {
      expect(normalizeRegistrationConfig(legacyConfig)).toBe(legacyConfig);
    });

    it('returns a config without registrationForm unchanged', () => {
      const config: RawRegistrationConfig = { defaultVisitType: 'OPD' };
      expect(normalizeRegistrationConfig(config)).toBe(config);
    });
  });

  describe('flat format: sections', () => {
    const result = normalizeRegistrationConfig({
      registrationForm: flatRegistrationForm,
    });

    it('builds the sections in the order they are listed', () => {
      expect(result.registrationForm?.sections.map((s) => s.name)).toEqual([
        'address',
        'contact',
        'identifiers',
        'relations',
      ]);
    });

    it('uses the section label as the translation key', () => {
      expect(result.registrationForm?.sections[1]).toEqual({
        name: 'contact',
        translationKey: 'REGISTRATION_SECTION_CONTACT_DETAILS',
        controls: [{ type: 'contactInfo' }],
      });
    });

    it('drops sections that only hold the profile, because the page renders it itself', () => {
      const names = result.registrationForm?.sections.map((s) => s.name);
      expect(names).not.toContain('basic');
    });

    it('drops sections without any block', () => {
      const names = result.registrationForm?.sections.map((s) => s.name);
      expect(names).not.toContain('additional');
    });

    it('keeps the order of blocks inside one section', () => {
      const config = normalizeRegistrationConfig({
        registrationForm: {
          sections: [{ id: 'one', label: 'ONE' }],
          blocks: [
            { type: 'relationships', section: 'one' },
            { type: 'address', section: 'one' },
          ],
        },
      });
      expect(config.registrationForm?.sections[0].controls).toEqual([
        { type: 'relationships' },
        { type: 'address' },
      ]);
    });

    it('ignores blocks that point to an unknown section', () => {
      const config = normalizeRegistrationConfig({
        registrationForm: {
          sections: [{ id: 'one', label: 'ONE' }],
          blocks: [{ type: 'address', section: 'does-not-exist' }],
        },
      });
      expect(config.registrationForm?.sections).toEqual([]);
    });

    it('keeps collapsible', () => {
      const config = normalizeRegistrationConfig({
        registrationForm: {
          sections: [{ id: 'one', label: 'ONE', collapsible: false }],
          blocks: [{ type: 'address', section: 'one' }],
        },
      });
      expect(config.registrationForm?.sections[0].collapsible).toBe(false);
    });
  });

  describe('flat format: profile block', () => {
    it('writes required and shown onto the legacy flags', () => {
      const result = normalizeRegistrationConfig({
        registrationForm: flatRegistrationForm,
      });
      expect(result.patientInformation).toMatchObject({
        isFirstNameMandatory: true,
        isMiddleNameMandatory: false,
        isLastNameMandatory: true,
        isGenderMandatory: true,
        isDateOfBirthMandatory: true,
        showMiddleName: true,
        showLastName: true,
      });
    });

    it('lets the block win over the legacy flags', () => {
      const result = normalizeRegistrationConfig({
        patientInformation: { isLastNameMandatory: true, showLastName: true },
        registrationForm: {
          sections: [{ id: 'basic', label: 'BASIC' }],
          blocks: [
            {
              type: 'profile',
              section: 'basic',
              attributes: [{ name: 'lastName', required: false, shown: false }],
            },
          ],
        },
      });
      expect(result.patientInformation).toMatchObject({
        isLastNameMandatory: false,
        showLastName: false,
      });
    });

    it('keeps the legacy mandatory flag when the block does not set required', () => {
      const result = normalizeRegistrationConfig({
        patientInformation: { isFirstNameMandatory: false },
        registrationForm: {
          sections: [{ id: 'basic', label: 'BASIC' }],
          blocks: [
            {
              type: 'profile',
              section: 'basic',
              attributes: [{ name: 'firstName', shown: true }],
            },
          ],
        },
      });
      expect(result.patientInformation?.isFirstNameMandatory).toBe(false);
    });

    it('leaves the flags untouched when there is no profile block', () => {
      const result = normalizeRegistrationConfig({
        patientInformation: { isGenderMandatory: false },
        registrationForm: {
          sections: [{ id: 'address', label: 'ADDRESS' }],
          blocks: [{ type: 'address', section: 'address' }],
        },
      });
      expect(result.patientInformation?.isGenderMandatory).toBe(false);
    });

    it('does not touch other patientInformation settings', () => {
      const result = normalizeRegistrationConfig({
        patientInformation: { showBirthTime: true },
        registrationForm: flatRegistrationForm,
      });
      expect(result.patientInformation?.showBirthTime).toBe(true);
    });
  });

  describe('flat format: contact and additional info blocks', () => {
    it('maps block attributes onto the legacy attribute list', () => {
      const result = normalizeRegistrationConfig({
        registrationForm: flatRegistrationForm,
      });
      expect(result.patientInformation?.contactInformation?.attributes).toEqual(
        [
          {
            field: 'phoneNumber',
            translationKey: 'REGISTRATION_PHONE_NUMBER',
            required: true,
          },
          {
            field: 'alternatePhoneNumber',
            translationKey: 'REGISTRATION_ALTERNATE_PHONE_NUMBER',
            required: undefined,
          },
        ],
      );
    });

    it('falls back to the field name when an attribute has no label', () => {
      const result = normalizeRegistrationConfig({
        registrationForm: {
          sections: [{ id: 'additional', label: 'ADDITIONAL' }],
          blocks: [
            {
              type: 'additionalInfo',
              section: 'additional',
              attributes: [{ name: 'email', shown: true }],
            },
          ],
        },
      });
      expect(
        result.patientInformation?.additionalPatientInformation?.attributes,
      ).toEqual([
        { field: 'email', translationKey: 'email', required: undefined },
      ]);
    });

    it('leaves out attributes with shown: false', () => {
      const result = normalizeRegistrationConfig({
        registrationForm: {
          sections: [{ id: 'contact', label: 'CONTACT' }],
          blocks: [
            {
              type: 'contactInfo',
              section: 'contact',
              attributes: [
                { name: 'phoneNumber', shown: true },
                { name: 'alternatePhoneNumber', shown: false },
              ],
            },
          ],
        },
      });
      expect(
        result.patientInformation?.contactInformation?.attributes?.map(
          (a) => a.field,
        ),
      ).toEqual(['phoneNumber']);
    });

    it('replaces the legacy attribute list when the block has attributes', () => {
      const result = normalizeRegistrationConfig({
        ...legacyConfig,
        registrationForm: {
          sections: [{ id: 'contact', label: 'CONTACT' }],
          blocks: [
            {
              type: 'contactInfo',
              section: 'contact',
              attributes: [{ name: 'alternatePhoneNumber', shown: true }],
            },
          ],
        },
      });
      expect(
        result.patientInformation?.contactInformation?.attributes?.map(
          (a) => a.field,
        ),
      ).toEqual(['alternatePhoneNumber']);
    });

    it('keeps the legacy attribute list when the block has no attributes', () => {
      const result = normalizeRegistrationConfig({
        ...legacyConfig,
        registrationForm: {
          sections: [{ id: 'contact', label: 'CONTACT' }],
          blocks: [{ type: 'contactInfo', section: 'contact' }],
        },
      });
      expect(
        result.patientInformation?.contactInformation?.attributes?.map(
          (a) => a.field,
        ),
      ).toEqual(['phoneNumber']);
    });
  });
});
