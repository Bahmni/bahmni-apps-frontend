import {
  updateFhirPatient,
  createRelatedPerson,
  deleteRelatedPerson,
  PatientIdentifier,
  PatientAddress,
  AUDIT_LOG_EVENT_DETAILS,
  AuditEventType,
  dispatchAuditEvent,
  getUserLoginLocation,
  getEpisodesOfCareByPatientIds,
  useTranslation,
} from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Patient } from 'fhir/r4';
import type { RelationshipData } from '../components/forms/patientRelationships/PatientRelationships';
import { BLOCKED_BY_DUPLICATES } from '../constants/app';
import {
  BasicInfoData,
  PersonAttributesData,
  AdditionalIdentifiersData,
} from '../models/patient';
import { DuplicateCheckFailedError } from '../utils/duplicatesFoundError';
import { buildFhirPatient } from '../utils/fhirPatientMapper';
import { buildRelatedPersonPayload } from '../utils/patientDataConverter';
import { useIdentifierTypes } from './useAdditionalIdentifiers';
import { usePersonAttributes } from './usePersonAttributes';

const TRAILING_BRACKETED_SUFFIX = /\s\[.*\]$/;

class RelationshipError extends Error {}

// A verified applicant is one with an episode of care. If the lookup fails the
// applicant is treated as unverified, which checks for duplicates before saving.
const hasEpisodeOfCare = async (patientUuid: string): Promise<boolean> => {
  try {
    const episodes = await getEpisodesOfCareByPatientIds([patientUuid]);
    return (episodes[patientUuid]?.length ?? 0) > 0;
  } catch {
    return false;
  }
};

interface UpdatePatientFormData {
  patientUuid: string;
  profile: BasicInfoData & {
    dobEstimated: boolean;
    patientIdentifier: PatientIdentifier;
    image?: string;
  };
  address: PatientAddress;
  contact: PersonAttributesData;
  additional: PersonAttributesData;
  additionalIdentifiers: AdditionalIdentifiersData;
  additionalIdentifiersInitialData?: AdditionalIdentifiersData;
  relationships?: RelationshipData[];
  checkDuplicates?: (patient: Patient) => Promise<Patient[]>;
}

function buildIdentifierTypeNames(
  types?: { uuid: string; name: string }[],
): Record<string, string> {
  const map: Record<string, string> = {};
  types?.forEach((t) => {
    map[t.uuid] = t.name;
  });
  return map;
}

export const useUpdatePatient = () => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const { personAttributes } = usePersonAttributes();
  const { data: identifierTypes } = useIdentifierTypes();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (formData: UpdatePatientFormData) => {
      const payload = buildFhirPatient({
        profile: formData.profile,
        address: formData.address,
        contact: formData.contact,
        additional: formData.additional,
        additionalIdentifiers: formData.additionalIdentifiers,
        additionalIdentifiersInitialData:
          formData.additionalIdentifiersInitialData,
        identifierTypeNames: buildIdentifierTypeNames(identifierTypes),
        loginLocationUuid: getUserLoginLocation()?.uuid,
        personAttributes,
        patientUuid: formData.patientUuid,
      });

      // Verified applicants are saved first and checked afterwards, everyone
      // else is checked before saving.
      const checkAfterSave =
        !!formData.checkDuplicates &&
        (await hasEpisodeOfCare(formData.patientUuid));

      if (formData.checkDuplicates && !checkAfterSave) {
        const duplicates = await formData.checkDuplicates(payload);

        if (duplicates.length > 0)
          return { [BLOCKED_BY_DUPLICATES]: duplicates };
      }

      const patient = await updateFhirPatient<Patient>(
        formData.patientUuid,
        payload,
      );

      if (formData.relationships?.length) {
        const newRels = formData.relationships.filter(
          (rel) =>
            !rel.isExisting &&
            !rel.isDeleted &&
            rel.patientUuid &&
            rel.relationshipType,
        );
        const deletedRels = formData.relationships.filter(
          (rel) => rel.isExisting && rel.isDeleted,
        );

        const results = await Promise.allSettled([
          ...newRels.map((rel) =>
            createRelatedPerson(
              buildRelatedPersonPayload(formData.patientUuid, rel),
            ),
          ),
          ...deletedRels.map((rel) => deleteRelatedPerson(rel.id)),
        ]);
        if (results.some((r) => r.status === 'rejected')) {
          throw new RelationshipError(t('ERROR_SAVING_RELATIONSHIPS_MESSAGE'));
        }
      }

      if (formData.checkDuplicates && checkAfterSave) {
        try {
          await formData.checkDuplicates(payload);
        } catch {
          // The edit is already saved; a failed check was reported by the caller.
        }
      }

      return patient;
    },
    onSuccess: (response, variables) => {
      if (response && BLOCKED_BY_DUPLICATES in response) return;
      addNotification({
        title: t('NOTIFICATION_SUCCESS_TITLE'),
        message: t('NOTIFICATION_PATIENT_UPDATED_SUCCESSFULLY'),
        type: 'success',
        timeout: 5000,
      });

      const patientUuid = response?.id;
      if (patientUuid) {
        queryClient.invalidateQueries({
          queryKey: ['formattedPatient', variables.patientUuid],
        });

        const hasRelationshipChanges = variables.relationships?.some(
          (rel) =>
            (!rel.isExisting &&
              !rel.isDeleted &&
              !!rel.patientUuid &&
              !!rel.relationshipType) ||
            (rel.isExisting && rel.isDeleted),
        );
        if (hasRelationshipChanges) {
          queryClient.invalidateQueries({
            queryKey: ['relatedPersons', variables.patientUuid],
          });
        }

        dispatchAuditEvent({
          eventType: AUDIT_LOG_EVENT_DETAILS.EDIT_PATIENT_DETAILS
            .eventType as AuditEventType,
          patientUuid,
          module: AUDIT_LOG_EVENT_DETAILS.EDIT_PATIENT_DETAILS.module,
        });
      }
    },
    onError: (error) => {
      if (error instanceof DuplicateCheckFailedError) return;
      const message = (
        error instanceof Error ? error.message : String(error)
      ).replace(TRAILING_BRACKETED_SUFFIX, '');
      addNotification({
        type: 'error',
        title: t(
          error instanceof RelationshipError
            ? 'ERROR_SAVING_RELATIONSHIPS'
            : 'ERROR_UPDATING_PATIENT',
        ),
        message,
      });
    },
  });

  return mutation;
};
