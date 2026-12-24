import { searchConceptByName, type ConceptData } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { ADT_NOTES_CONCEPT_VIEW } from '../constants/admit';
import { inpatientKeys } from '../constants/queryKeys';
import type { NoteConcept } from '../domain/admitRequest';

const toNoteConcept = (concept: ConceptData | null): NoteConcept | null =>
  concept
    ? {
        uuid: concept.uuid,
        name: concept.name.name,
        dataType: concept.datatype.display,
      }
    : null;

/**
 * The ADT notes concept named by the config `dashboard.conceptName` (FR-ADMIT-011). Idle without a name or while the
 * Admit Summary is closed; `null` data or an error means "notes unavailable".
 */
export const useAdtNotesConcept = (
  conceptName: string | undefined,
  enabled: boolean,
) =>
  useQuery({
    queryKey: inpatientKeys.adtNotesConcept(conceptName ?? ''),
    queryFn: () =>
      searchConceptByName(conceptName as string, ADT_NOTES_CONCEPT_VIEW),
    enabled: enabled && !!conceptName,
    staleTime: Infinity,
    select: toNoteConcept,
  });
