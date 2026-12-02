import { searchFHIRConcepts } from '@bahmni/services';
import { ActionReason } from '../actionModal/models';

/**
 * Loads the selectable reasons of a program action: the members of its configured concept set.
 */
export const fetchActionReasons = async (
  reasonConceptSetUuid: string,
): Promise<ActionReason[]> => {
  const valueSet = await searchFHIRConcepts(reasonConceptSetUuid);
  return (valueSet.expansion?.contains ?? []).map((concept) => ({
    uuid: concept.code ?? '',
    display: concept.display ?? concept.code ?? '',
  }));
};
