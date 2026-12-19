import { useTranslation } from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { useMutation } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { InpatientDataError } from '../domain/errors';
import { mapQueueRow, type QueueRowView } from '../domain/mapQueueRow';
import { useInpatientConfig } from '../providers/inpatientConfig';
import { searchPatientsForQueues } from '../services/patientSearch';
import { readLoginLocationUuid } from './loginLocation';

/**
 * The lucene search of the "All" queue (FR-QUEUE-021..023). A search is a user action, not a query: the term never
 * enters a query key (R-21), a second submit while one is in flight is ignored, the previous rows stay until the
 * response, and a failure raises one error notification and clears the rows.
 */
export const usePatientSearch = () => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const { inpatientConfig } = useInpatientConfig();
  const [rows, setRows] = useState<QueueRowView[]>([]);
  const inFlight = useRef(false);
  const filterOut = inpatientConfig?.filterOutAttributeForAllSearch?.[0];

  const mutation = useMutation({
    mutationFn: async (term: string): Promise<QueueRowView[]> => {
      const loginLocationUuid = readLoginLocationUuid();
      if (!loginLocationUuid) throw new InpatientDataError('locationMissing');
      const found = await searchPatientsForQueues({
        term,
        loginLocationUuid,
        filterOut,
      });
      return found.map((row) => mapQueueRow(row));
    },
    onSuccess: setRows,
    onError: () => {
      setRows([]);
      addNotification({
        type: 'error',
        title: t('INPATIENT_QUEUE_SEARCH_ERROR_TITLE'),
        message: t('INPATIENT_QUEUE_SEARCH_ERROR'),
      });
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });
  const { mutate } = mutation;

  const search = useCallback(
    (term: string) => {
      if (inFlight.current) return;
      inFlight.current = true;
      mutate(term);
    },
    [mutate],
  );

  return {
    rows,
    search,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
  };
};
