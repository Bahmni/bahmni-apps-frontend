import { useTranslation } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { OCCUPANCY_POLLING_OPTIONS } from '../constants/data';
import { buildAdmissionLocationDetail } from '../domain/rooms';
import { inpatientKeys } from '../services/queryKeys';
import { getAdmissionLocationDetail } from '../services/ward';
import type { AdmissionLocationLayout } from '../services/ward';

/** One ward with its rooms grouped and counted from the layout; disabled until a ward uuid is known. */
export const useWardDetail = (wardUuid: string | undefined) => {
  const { i18n } = useTranslation();
  const select = useCallback(
    (layout: AdmissionLocationLayout) =>
      buildAdmissionLocationDetail(layout, i18n.language),
    [i18n.language],
  );
  return useQuery({
    queryKey: inpatientKeys.ward(wardUuid ?? ''),
    queryFn: () => getAdmissionLocationDetail(wardUuid as string),
    enabled: !!wardUuid,
    select,
    ...OCCUPANCY_POLLING_OPTIONS,
  });
};
