import type {
  PatientInformationConfig,
  RawRegistrationConfig,
  RegistrationConfig,
  RegistrationFormBlock,
  RegistrationFormBlockAttribute,
  RegistrationFormSection,
  RawRegistrationFormSection,
} from './models';

const PROFILE_BLOCK_TYPE = 'profile';

type ProfileFlag =
  | 'isFirstNameMandatory'
  | 'isMiddleNameMandatory'
  | 'isLastNameMandatory'
  | 'isGenderMandatory'
  | 'isDateOfBirthMandatory'
  | 'showMiddleName'
  | 'showLastName';

/**
 * Maps a Profile attribute (by name) to the legacy flags in patientInformation
 * that the Profile form reads today.
 */
const PROFILE_ATTRIBUTE_FLAGS: Record<
  string,
  { required?: ProfileFlag; shown?: ProfileFlag }
> = {
  firstName: { required: 'isFirstNameMandatory' },
  middleName: { required: 'isMiddleNameMandatory', shown: 'showMiddleName' },
  lastName: { required: 'isLastNameMandatory', shown: 'showLastName' },
  gender: { required: 'isGenderMandatory' },
  dateOfBirth: { required: 'isDateOfBirthMandatory' },
};

const applyProfileBlock = (
  patientInformation: PatientInformationConfig,
  block: RegistrationFormBlock,
): PatientInformationConfig => {
  const result: PatientInformationConfig = { ...patientInformation };

  block.attributes?.forEach((attribute) => {
    const flags = PROFILE_ATTRIBUTE_FLAGS[attribute.name];
    if (!flags) return;

    // Only values written in the block override the legacy flags, so an
    // attribute without `required` / `shown` keeps the legacy value or default.
    if (attribute.required !== undefined && flags.required) {
      result[flags.required] = attribute.required;
    }
    if (attribute.shown !== undefined && flags.shown) {
      result[flags.shown] = attribute.shown;
    }
  });

  return result;
};

const toLegacyAttributes = (attributes: RegistrationFormBlockAttribute[]) =>
  attributes
    .filter((attribute) => attribute.shown !== false)
    .map((attribute) => ({
      field: attribute.name,
      translationKey: attribute.label ?? attribute.name,
      required: attribute.required,
    }));

const applyBlocks = (
  patientInformation: PatientInformationConfig | undefined,
  blocks: RegistrationFormBlock[],
): PatientInformationConfig => {
  let result: PatientInformationConfig = { ...patientInformation };

  blocks.forEach((block) => {
    switch (block.type) {
      case PROFILE_BLOCK_TYPE:
        result = applyProfileBlock(result, block);
        break;
      case 'contactInfo':
        // A block without attributes only places the block; the fields then
        // keep coming from patientInformation.contactInformation.
        if (block.attributes) {
          result = {
            ...result,
            contactInformation: {
              ...result.contactInformation,
              ...(block.label && { translationKey: block.label }),
              attributes: toLegacyAttributes(block.attributes),
            },
          };
        }
        break;
      case 'additionalInfo':
        if (block.attributes) {
          result = {
            ...result,
            additionalPatientInformation: {
              ...result.additionalPatientInformation,
              ...(block.label && { translationKey: block.label }),
              attributes: toLegacyAttributes(block.attributes),
            },
          };
        }
        break;
      default:
        break;
    }
  });

  return result;
};

const isLegacySection = (section: RawRegistrationFormSection): boolean =>
  section.controls !== undefined;

const normalizeSections = (
  sections: RawRegistrationFormSection[],
  blocks: RegistrationFormBlock[],
): RegistrationFormSection[] =>
  sections.flatMap((section): RegistrationFormSection[] => {
    if (isLegacySection(section)) {
      return [
        {
          name: section.name ?? '',
          translationKey: section.translationKey,
          collapsible: section.collapsible,
          controls: section.controls ?? [],
        },
      ];
    }

    if (!section.id) return [];

    // The Profile is always rendered first by the page itself, so it is not a
    // control of a section.
    const controls = blocks
      .filter(
        (block) =>
          block.section === section.id && block.type !== PROFILE_BLOCK_TYPE,
      )
      .map((block) => ({ type: block.type }));

    if (controls.length === 0) return [];

    return [
      {
        name: section.id,
        translationKey: section.label,
        collapsible: section.collapsible,
        controls,
      },
    ];
  });

/**
 * Turns the registration config as written in app.json into the shape the
 * registration app reads. It understands both formats:
 *
 * - legacy: registrationForm.sections[].controls[] plus the field settings in
 *   patientInformation (returned as it is)
 * - flat: registrationForm.sections[] (id + label) plus registrationForm.blocks[]
 *   (type + section + attributes). The block settings are written onto the
 *   legacy fields, so the components do not change.
 *
 * When both are present the block settings win over the legacy ones.
 */
export const normalizeRegistrationConfig = (
  raw: RawRegistrationConfig,
): RegistrationConfig => {
  const form = raw.registrationForm;
  if (!form) return raw as RegistrationConfig;

  const isAllLegacy = !form.blocks && form.sections.every(isLegacySection);
  if (isAllLegacy) return raw as RegistrationConfig;

  const blocks = form.blocks ?? [];

  return {
    ...raw,
    patientInformation:
      blocks.length > 0
        ? applyBlocks(raw.patientInformation, blocks)
        : raw.patientInformation,
    registrationForm: { sections: normalizeSections(form.sections, blocks) },
  };
};
