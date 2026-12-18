import { useTranslation } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { OCCUPANCY_POLLING_OPTIONS } from '../constants/data';
import { sortByName } from '../domain/rooms';
import { inpatientKeys } from '../services/queryKeys';
import { getAdmissionLocations } from '../services/ward';
import type { AdmissionLocationSummary } from '../services/ward';

/** The wards, sorted by name (numeric, locale-aware); kept fresh as occupancy data (FR-DATA-027, FR-DATA-040). */
export const useWards = () => {
  const { i18n } = useTranslation();
  const select = useCallback(
    (wards: AdmissionLocationSummary[]) => sortByName(wards, i18n.language),
    [i18n.language],
  );
  return useQuery({
    queryKey: inpatientKeys.wards(),
    queryFn: getAdmissionLocations,
    select,
    ...OCCUPANCY_POLLING_OPTIONS,
  });
};
