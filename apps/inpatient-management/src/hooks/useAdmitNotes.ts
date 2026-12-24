import { useState } from 'react';
import { useInpatientConfig } from '../providers/inpatientConfig';
import type { NoteState } from '../types/adtNotes';
import { useAdtNotesConcept } from './useAdtNotesConcept';

export type { NoteState } from '../types/adtNotes';

/** The ADT notes of the Admit Summary: the configured concept, its loading state and the typed draft (FR-ADMIT-011, 031). */
export const useAdmitNotes = (summaryOpen: boolean) => {
  const { inpatientConfig } = useInpatientConfig();
  const [noteText, setNoteText] = useState('');
  const conceptName = inpatientConfig?.dashboard?.conceptName;
  const concept = useAdtNotesConcept(conceptName, summaryOpen);

  let noteState: NoteState = 'ready';
  if (!conceptName) noteState = 'absent';
  else if (concept.isPending) noteState = 'loading';
  else if (concept.isError || concept.data === null) noteState = 'unavailable';

  return {
    conceptName: conceptName ?? '',
    noteConcept: concept.data ?? null,
    noteState,
    noteText,
    setNoteText,
  };
};
