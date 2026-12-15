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
  autoCompleteFields?: string[];
  showCasteSameAsLastNameCheckbox?: boolean;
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

export type RegistrationBlockType =
  | 'profile'
  | 'address'
  | 'contactInfo'
  | 'additionalInfo'
  | 'additionalIdentifiers'
  | 'relationships';

export type ProfileAttributeName =
  | 'firstName'
  | 'middleName'
  | 'lastName'
  | 'gender'
  | 'dateOfBirth'
  | 'dateOfBirthEstimated'
  | 'birthTime'
  | 'patientIdEnteredManually';

export interface RegistrationFormSection {
  id: string;
  label: string;
  collapsible?: boolean;
}

export interface RegistrationFormAttribute {
  name: string;
  label?: string;
  required?: boolean;
  shown: boolean;
}

export interface RegistrationFormBlock {
  type: RegistrationBlockType;
  section: string;
  label?: string;
  attributes?: RegistrationFormAttribute[];
}

export interface RegistrationFormConfig {
  sections: RegistrationFormSection[];
  blocks: RegistrationFormBlock[];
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

export interface RegistrationConfigContextType {
  registrationConfig: RegistrationConfig | null | undefined;
  isLoading: boolean;
  error: Error | null;
}
