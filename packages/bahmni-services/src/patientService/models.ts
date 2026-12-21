export interface Age {
  years: number;
  months: number;
  days: number;
}

export interface FormattedPatientData {
  id: string;
  fullName: string | null;
  givenName: string | null;
  familyName: string | null;
  gender: string | null;
  birthDate: string | null;
  birthtime: string | null;
  formattedAddress: string | null;
  formattedContact: string | null;
  identifiers: Map<string, string>;
  identifier: string | null;
  photoUrl?: string;
}

export interface PatientSearchResult {
  uuid: string;
  birthDate: Date | string;
  extraIdentifiers: string | null;
  personId: number;
  deathDate: Date | null;
  identifier: string;
  addressFieldValue: string | null;
  patientProgramAttributeValue: string | null;
  givenName: string;
  middleName: string;
  familyName: string;
  gender: string;
  dateCreated: Date;
  activeVisitUuid: string;
  customAttribute: string;
  hasBeenAdmitted: boolean;
  age: string;
}

export interface PatientSearchResultBundle {
  totalCount: number;
  pageOfResults: PatientSearchResult[] | AppointmentSearchResult[];
}

/** Request of the lucene patient search over all identifiers (name or any identifier). */
export interface PatientAllIdentifiersSearchRequest {
  term: string;
  loginLocationUuid: string;
  /** Patients with this attribute value are left out; sent only when both fields are non-empty. */
  filterOut?: { attrName: string; attrValue: string };
}

/** Query parameters sent to the lucene patient search over all identifiers. */
export interface PatientLuceneParams {
  filterOnAllIdentifiers: true;
  q: string;
  startIndex: 0;
  identifier: string;
  loginLocationUuid: string;
  attributeToFilterOut?: string;
  attributeValueToFilterOut?: string;
}

/** One row of the lucene search; the columns are defined by the server. */
export type PatientLuceneRowResponse = Record<string, unknown>;

/** Response of the lucene search; the rest of the envelope is undetermined, only `pageOfResults` is read. */
export interface PatientLuceneResponse {
  pageOfResults?: PatientLuceneRowResponse[];
}

export interface IdentifierSource {
  uuid: string;
  name: string;
  prefix: string;
}

export interface IdentifierType {
  uuid: string;
  name: string;
  description: string;
  format: string | null;
  required: boolean;
  primary: boolean;
  identifierSources: IdentifierSource[];
}

export type IdentifierTypesResponse = IdentifierType[];

export interface AppSetting {
  property: string;
  value: string;
}
export type AppSettingsResponse = AppSetting[];

// Patient Creation Models
export interface PatientName {
  uuid?: string;
  givenName: string;
  middleName?: string;
  familyName: string;
  display?: string;
  preferred?: boolean;
}

export interface PatientAddress {
  address1?: string;
  address2?: string;
  cityVillage?: string;
  countyDistrict?: string;
  stateProvince?: string;
  postalCode?: string;
  country?: string;
}

export interface PatientIdentifier {
  identifierSourceUuid?: string;
  identifierPrefix?: string;
  identifierType: string;
  identifierTypeName?: string;
  identifier?: string;
  preferred: boolean;
  voided?: boolean;
}

export interface PatientAttribute {
  attributeType: {
    uuid: string;
  };
  voided?: boolean;
  value?: string;
}

export interface CreatePatientRequest {
  patient: {
    person: {
      names: PatientName[];
      gender: string;
      birthdate: string;
      birthdateEstimated?: boolean;
      birthtime?: string | null;
      addresses?: PatientAddress[];
      attributes?: PatientAttribute[];
      deathDate?: string | null;
      causeOfDeath?: string;
    };
    identifiers: PatientIdentifier[];
  };
  relationships?: unknown[];
}

export interface CreatePatientResponse {
  patient: {
    uuid: string;
    display: string;
    person: {
      uuid: string;
      names: Array<{
        display: string;
      }>;
    };
    identifiers: Array<{
      identifier: string;
    }>;
  };
}

export interface AddressHierarchyEntry {
  name: string;
  uuid: string;
  userGeneratedId: string | null;
  level?: string;
  parent?: AddressHierarchyEntry;
}

export interface AddressHierarchyResponse {
  results: AddressHierarchyEntry[];
}

export interface OrderedAddressHierarchyLevel {
  name: string;
  addressField: string;
  required: boolean;
}

export type OrderedAddressHierarchyLevels = OrderedAddressHierarchyLevel[];

export interface AppointmentSearchResult extends PatientSearchResult {
  appointmentNumber?: string;
  appointmentDate?: string;
  appointmentReason?: string;
  appointmentStatus?: string;
  appointmentServiceUuid?: string;
}

export interface CheckInAppointmentResponse {
  appointmentUuid: string;
  status: string;
}
export interface Appointment {
  length: number;
  uuid: string;
  appointmentNumber: string;
  dateCreated: number;
  dateAppointmentScheduled: number;
  patient: Patient;
  service: AppointmentService;
  serviceType: ServiceType | null;
  provider: Provider | null;
  location: Location;
  startDateTime: number;
  endDateTime: number;
  appointmentKind: string;
  status: string;
  comments: string | null;
  additionalInfo: string | null;
  teleconsultation: string | null;
  providers: Provider[];
  reasons: Reason[];
}

export interface Patient {
  identifier: string;
  gender: string;
  name: string;
  uuid: string;
  birthDate: number;
  age: number;
  PatientIdentifier: string;
  customAttributes: [];
}

export interface AppointmentService {
  appointmentServiceId: number;
  name: string;
  description: string | null;
  speciality: null;
  startTime: string;
  endTime: string;
  maxAppointmentsLimit: number;
  durationMins: number | null;
  location: Location;
  uuid: string;
  color: string;
  initialAppointmentStatus: string | null;
  creatorName: string | null;
}

export interface Location {
  name: string;
  uuid: string;
}

export interface Provider {
  id?: number;
  name?: string;
  uuid?: string;
}

export interface Extensions {
  patientEmailDefined: boolean;
}

export interface Reason {
  conceptUuid: string;
  name: string;
}

export interface ServiceType {
  id?: number;
  name?: string;
  description?: string;
  uuid?: string;
}

export interface PatientProfileResponse {
  patient: {
    uuid: string;
    display?: string;
    identifiers: Array<{
      uuid?: string;
      identifier?: string;
      identifierType: {
        uuid: string;
        name: string;
        description?: string;
        format?: string;
        display?: string;
      };
      preferred: boolean;
      voided?: boolean;
    }>;
    person: {
      uuid: string;
      display?: string;
      gender: string;
      age?: number;
      birthdate: string;
      birthdateEstimated: boolean;
      birthtime?: string;
      dead?: boolean;
      deathDate?: string;
      names: Array<{
        uuid?: string;
        givenName: string;
        middleName?: string;
        familyName: string;
        display?: string;
        preferred?: boolean;
        voided?: boolean;
      }>;
      addresses?: Array<{
        uuid?: string;
        preferred?: boolean;
        address1?: string;
        address2?: string;
        address3?: string;
        address4?: string;
        address5?: string;
        address6?: string;
        cityVillage?: string;
        countyDistrict?: string;
        stateProvince?: string;
        country?: string;
        postalCode?: string;
        voided?: boolean;
      }>;
      attributes?: Array<{
        display?: string;
        uuid?: string;
        value: string | number | boolean;
        attributeType: {
          uuid?: string;
          display?: string;
          links: Array<{
            rel: string;
            uri: string;
            resourceAlias: string;
          }>;
        };
        voided?: boolean;
        links: Array<{
          rel: string;
          uri: string;
          resourceAlias: string;
        }>;
        resourceVersion: string;
      }>;
      voided?: boolean;
    };
    voided?: boolean;
    auditInfo?: {
      dateCreated?: string;
      dateChanged?: string;
    };
  };
  image?: string;
  relationships?: Relationship[];
  resourceVersion?: string;
}

/**
 * Concept answer for dropdown/select inputs
 */
export interface ConceptAnswer {
  uuid: string;
  name: {
    display: string;
  };
}

/**
 * Concept with answers for person attributes
 */
export interface PersonAttributeConcept {
  uuid: string;
  display: string;
  answers?: ConceptAnswer[];
}

/**
 * Person Attribute Type from OpenMRS
 * Represents custom attributes that can be added to person records
 */
export interface PersonAttributeType {
  uuid: string;
  name: string;
  sortWeight: number;
  description: string | null;
  format: string;
  concept?: PersonAttributeConcept | null;
}

export interface PersonAttributeTypesResponse {
  results: PersonAttributeType[];
}

// One entry of the fhir2Extension.telecomAttributeTypeMap global property: declares that a
// person attribute type should appear in Patient.telecom with the given system/use/rank.
export interface TelecomAttributeTypeMapping {
  attributeTypeUuid: string;
  system: string;
  use?: string;
  rank?: number;
}

export interface RelationshipType {
  uuid: string;
  display: string;
  aIsToB: string;
  bIsToA: string;
  description?: string;
  retired: boolean;
}

export interface RelationshipTypesResponse {
  results: RelationshipType[];
}

export interface Person {
  uuid: string;
  display: string;
  links?: Array<{
    rel: string;
    uri: string;
    resourceAlias?: string;
  }>;
}

export interface Relationship {
  uuid: string;
  display: string;
  personA: Person;
  relationshipType: {
    uuid: string;
    display: string;
    links?: Array<{
      rel: string;
      uri: string;
      resourceAlias?: string;
    }>;
  };
  personB: Person;
  voided: boolean;
  startDate: string | null;
  endDate: string | null;
  links?: Array<{
    rel: string;
    uri: string;
    resourceAlias?: string;
  }>;
  resourceVersion?: string;
}

export interface FhirRelatedPersonCoding {
  system?: string;
  code?: string;
  display?: string;
}

export interface FhirRelatedPersonRelationship {
  coding?: FhirRelatedPersonCoding[];
  text?: string;
}

export interface FhirRelatedPersonExtension {
  url: string;
  valueReference?: { reference: string };
}

export interface FhirRelatedPersonName {
  given?: string[];
  family?: string;
}

export interface FhirRelatedPersonPeriod {
  start?: string;
  end?: string;
}

export interface FhirRelatedPerson {
  resourceType: 'RelatedPerson';
  id?: string;
  patient: { reference: string };
  relationship?: FhirRelatedPersonRelationship[];
  extension?: FhirRelatedPersonExtension[];
  name?: FhirRelatedPersonName[];
  period?: FhirRelatedPersonPeriod;
}

export interface FhirRelatedPersonBundle {
  resourceType: 'Bundle';
  entry?: { resource?: FhirRelatedPerson }[];
}

export interface ExpectedFieldConfig {
  field: string;
  type?: 'string' | 'date' | 'numeric';
  translationKey: string;
}
export interface SearchActionConfig {
  translationKey: string;
  type: 'navigate' | 'changeStatus' | 'checkInAndStartVisit';
  enabledRule?: Array<{
    type:
      | 'privilegeCheck'
      | 'statusCheck'
      | 'appDateCheck'
      | 'appointmentService';
    values?: string[];
    excludeValues?: string[];
  }>;
  onAction: {
    navigation?: string;
    status?: string;
    submit?: string;
  };
  onSuccess?: {
    notification: string;
  };
}
export interface PatientSearchField {
  translationKey: string;
  fields: string[];
  actions?: SearchActionConfig[];
  columnTranslationKeys: string[];
  expectedFields?: ExpectedFieldConfig[];
  type: 'person' | 'address' | 'program' | 'appointment';
}

export interface AppointmentSearchField extends PatientSearchField {
  actions: SearchActionConfig[];
}
