import { get } from '../api';
import { FULL_REPRESENTATION } from '../constants/app';
import { getAllPages } from '../utils/paging';
import { ADMISSION_LOCATION_LIST_URL, admissionLocationUrl } from './constants';
import type {
  AdmissionLocationDetailResponse,
  AdmissionLocationEntryResponse,
} from './models';

/** GET admissionLocation/ (paged, all pages): the wards with their bed counts. */
export const getAdmissionLocations = (): Promise<
  AdmissionLocationEntryResponse[]
> => getAllPages<AdmissionLocationEntryResponse>(ADMISSION_LOCATION_LIST_URL);

/** GET admissionLocation/{wardUuid}?v=full: the ward with its totals and bed layout. */
export const getAdmissionLocationDetail = (
  wardUuid: string,
): Promise<AdmissionLocationDetailResponse> =>
  get<AdmissionLocationDetailResponse>(admissionLocationUrl(wardUuid), {
    params: { v: FULL_REPRESENTATION },
  });
