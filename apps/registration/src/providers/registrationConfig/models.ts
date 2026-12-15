import { Extension } from '@bahmni/services';
import type { PrintOption } from '@bahmni/widgets';

export interface PatientPhotoConfig {
  widthPx?: number;
  heightPx?: number;
  minWidthPx?: number;
  maxWidthPx?: number;
  minHeightPx?: number;
  maxHeightPx?: number;
  maxFileSizeKb?: number;
}

export interface PatientInformationConfig {
  defaultIdentifierPrefix?: string;
  autoCompleteFields?: string[];
  showMiddleName?: boolean;
  showLastName?: boolean;
  isFirstNameMandatory?: boolean;
  isMiddleNameMandatory?: boolean;
  isLastNameMandatory?: boolean;
  isGenderMandatory?: boolean;
  isDateOfBirthMandatory?: boolean;
  patientNameDisplayOrder?: string[];
  showBirthTime?: boolean;
  showCasteSameAsLastNameCheckbox?: boolean;
  showDOBEstimated?: boolean;
  showEnterManually?: boolean;
  contactInformation?: {
    translationKey?: string;
    attributes?: Array<{
      field: string;
      translationKey: string;
      required?: boolean;
    }>;
  };
  additionalPatientInformation?: {
    translationKey?: string;
    attributes?: Array<{
      field: string;
      translationKey: string;
      required?: boolean;
    }>;
  };
  hiddenAttributes?: string[];
  defaults?: Record<string, unknown>;
  addressHierarchy?: {
    showAddressFieldsTopDown?: boolean;
    strictAutocompleteFromLevel?: string;
    requiredFields?: string[];
    expectedFields?: Array<{
      addressField: string;
      translationKey: string;
    }>;
  };
  patientPhoto?: PatientPhotoConfig;
}

export interface FieldValidationRule {
  pattern: string;
  errorMessage: string;
}

export interface FieldValidationConfig {
  [fieldName: string]: FieldValidationRule;
}

export interface RegistrationFormControl {
  type: string;
  titleTranslationKey?: string;
}

export interface RegistrationFormSection {
  name: string;
  translationKey?: string;
  collapsible?: boolean;
  controls: RegistrationFormControl[];
}

export interface RegistrationFormConfig {
  sections: RegistrationFormSection[];
}

/**
 * Settings of one field of a block, as written in app.json.
 * `shown` is always written (the schema requires it), so there is no default.
 */
export interface RegistrationFormBlockAttribute {
  name: string;
  label?: string;
  required?: boolean;
  shown: boolean;
}

/**
 * One block of the registration form, as written in app.json
 * (registrationForm.blocks). The block belongs to a section by section id.
 */
export interface RegistrationFormBlock {
  type: string;
  section: string;
  label?: string;
  attributes?: RegistrationFormBlockAttribute[];
}

/**
 * A section as written in app.json: either the legacy shape
 * (name + controls) or the flat shape (id + label).
 */
export interface RawRegistrationFormSection {
  id?: string;
  label?: string;
  name?: string;
  translationKey?: string;
  collapsible?: boolean;
  controls?: RegistrationFormControl[];
}

export interface RawRegistrationFormConfig {
  sections: RawRegistrationFormSection[];
  blocks?: RegistrationFormBlock[];
}

export interface DuplicateDetectionConfig {
  match: boolean;
  featureURL: string;
  requiredPrivileges?: string[];
}

export interface RegistrationConfig {
  defaultVisitType?: string;
  registrationEncounterType?: string;
  patientInformation?: PatientInformationConfig;
  fieldValidation?: FieldValidationConfig;
  registrationForm?: RegistrationFormConfig;
  printOptions?: PrintOption[];
  extensions?: Extension[];
  duplicateDetection?: DuplicateDetectionConfig;
}

/**
 * The registration config exactly as it is written in app.json, before it is
 * normalized into RegistrationConfig.
 */
export interface RawRegistrationConfig
  extends Omit<RegistrationConfig, 'registrationForm'> {
  registrationForm?: RawRegistrationFormConfig;
}

export interface RegistrationConfigContextType {
  registrationConfig: RegistrationConfig | null | undefined;
  isLoading: boolean;
  error: Error | null;
}
