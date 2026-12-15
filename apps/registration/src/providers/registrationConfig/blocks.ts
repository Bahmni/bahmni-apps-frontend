import type {
  ProfileAttributeName,
  RegistrationBlockType,
  RegistrationConfig,
  RegistrationFormBlock,
  RegistrationFormAttribute,
} from './models';

export interface ProfileAttributeSettings {
  required: boolean;
  shown: boolean;
}

export type ProfileSettings = Record<
  ProfileAttributeName,
  ProfileAttributeSettings
>;

const PROFILE_DEFAULTS: ProfileSettings = {
  firstName: { required: true, shown: true },
  middleName: { required: false, shown: false },
  lastName: { required: false, shown: false },
  gender: { required: true, shown: true },
  dateOfBirth: { required: true, shown: true },
  dateOfBirthEstimated: { required: false, shown: true },
  birthTime: { required: false, shown: false },
  patientIdEnteredManually: { required: false, shown: false },
};

export const getBlock = (
  config: RegistrationConfig | null | undefined,
  type: RegistrationBlockType,
): RegistrationFormBlock | undefined =>
  config?.registrationForm?.blocks.find((block) => block.type === type);

export const getBlocksForSection = (
  config: RegistrationConfig | null | undefined,
  sectionId: string,
): RegistrationFormBlock[] =>
  config?.registrationForm?.blocks.filter(
    (block) => block.section === sectionId,
  ) ?? [];

export const getBlockAttributes = (
  config: RegistrationConfig | null | undefined,
  type: RegistrationBlockType,
): RegistrationFormAttribute[] => getBlock(config, type)?.attributes ?? [];

export const getProfileSettings = (
  config: RegistrationConfig | null | undefined,
): ProfileSettings => {
  const settings = { ...PROFILE_DEFAULTS };

  getBlockAttributes(config, 'profile').forEach((attribute) => {
    const name = attribute.name as ProfileAttributeName;
    if (!(name in settings)) return;
    settings[name] = {
      required: attribute.required ?? settings[name].required,
      shown: attribute.shown,
    };
  });

  return settings;
};
