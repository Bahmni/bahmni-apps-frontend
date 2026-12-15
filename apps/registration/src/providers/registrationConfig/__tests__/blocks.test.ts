import {
  getBlock,
  getBlockAttributes,
  getBlocksForSection,
  getProfileSettings,
} from '../blocks';
import type { RegistrationConfig } from '../models';

const config: RegistrationConfig = {
  registrationForm: {
    sections: [
      { id: 'basic', label: 'BASIC' },
      { id: 'contact', label: 'CONTACT' },
    ],
    blocks: [
      {
        type: 'profile',
        section: 'basic',
        attributes: [
          { name: 'middleName', required: true, shown: true },
          { name: 'lastName', shown: false },
          { name: 'birthTime', shown: true },
          { name: 'unknownField', required: true, shown: true },
        ],
      },
      { type: 'address', section: 'contact' },
      {
        type: 'contactInfo',
        section: 'contact',
        attributes: [{ name: 'phoneNumber', required: true, shown: true }],
      },
    ],
  },
};

describe('registration config blocks', () => {
  it('finds a block by type', () => {
    expect(getBlock(config, 'address')?.section).toBe('contact');
    expect(getBlock(config, 'relationships')).toBeUndefined();
  });

  it('lists the blocks of a section in config order', () => {
    expect(getBlocksForSection(config, 'contact').map((b) => b.type)).toEqual([
      'address',
      'contactInfo',
    ]);
    expect(getBlocksForSection(config, 'missing')).toEqual([]);
  });

  it('returns the attributes of a block, or an empty list', () => {
    expect(getBlockAttributes(config, 'contactInfo')).toHaveLength(1);
    expect(getBlockAttributes(config, 'address')).toEqual([]);
    expect(getBlockAttributes(undefined, 'contactInfo')).toEqual([]);
  });

  describe('getProfileSettings', () => {
    it('applies the profile block', () => {
      const settings = getProfileSettings(config);

      expect(settings.middleName).toEqual({ required: true, shown: true });
      expect(settings.lastName).toEqual({ required: false, shown: false });
      expect(settings.birthTime).toEqual({ required: false, shown: true });
    });

    it('keeps the defaults for attributes the block does not mention', () => {
      const settings = getProfileSettings(config);

      expect(settings.firstName).toEqual({ required: true, shown: true });
      expect(settings.gender).toEqual({ required: true, shown: true });
      expect(settings.dateOfBirth).toEqual({ required: true, shown: true });
      expect(settings.dateOfBirthEstimated).toEqual({
        required: false,
        shown: true,
      });
      expect(settings.patientIdEnteredManually.shown).toBe(false);
    });

    it('uses the defaults without a profile block', () => {
      const settings = getProfileSettings(undefined);

      expect(settings.firstName.required).toBe(true);
      expect(settings.middleName).toEqual({ required: false, shown: false });
      expect(settings.lastName).toEqual({ required: false, shown: false });
    });

    it('ignores attributes that are not profile fields', () => {
      expect(getProfileSettings(config)).not.toHaveProperty('unknownField');
    });
  });
});
