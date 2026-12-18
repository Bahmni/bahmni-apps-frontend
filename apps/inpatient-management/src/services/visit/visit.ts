import { get, getVisitLocationUUID } from '@bahmni/services';
import {
  ACTIVE_VISIT_REPRESENTATION,
  VISIT_SUMMARY_URL,
  VISIT_URL,
} from './constants';
import type {
  ActiveVisit,
  IpdDetails,
  RawIpdDetails,
  RawVisitList,
  RawVisitSummary,
  VisitSummary,
} from './models';

const toIpdDetails = (
  raw: RawIpdDetails | null | undefined,
): IpdDetails | null =>
  raw
    ? {
        uuid: raw.uuid ?? '',
        date: raw.date ?? null,
        provider: raw.provider ?? null,
        notes: raw.notes ?? null,
      }
    : null;

/** GET bahmnicore/visitLocation/{loginLocationUuid}: the visit location of a login location. */
export const getVisitLocation = (
  loginLocationUuid: string,
): Promise<{ uuid: string }> => getVisitLocationUUID(loginLocationUuid);

/** GET visit?patient=: the open visits of a patient with their location. */
export const getActiveVisits = async (
  patientUuid: string,
): Promise<ActiveVisit[]> => {
  const { results } = await get<RawVisitList>(VISIT_URL, {
    params: {
      patient: patientUuid,
      includeInactive: false,
      v: ACTIVE_VISIT_REPRESENTATION,
    },
  });
  return (results ?? []).map((raw) => ({
    uuid: raw.uuid,
    visitTypeName: raw.visitType?.name ?? raw.visitType?.display ?? null,
    startDatetime: raw.startDatetime ?? null,
    stopDatetime: raw.stopDatetime ?? null,
    locationUuid: raw.location?.uuid ?? null,
  }));
};

/** GET bahmnicore/visit/summary?visitUuid=: the admission and discharge state of a visit, `null` for an empty body. */
export const getVisitSummary = async (
  visitUuid: string,
): Promise<VisitSummary | null> => {
  const raw = await get<RawVisitSummary | '' | null>(VISIT_SUMMARY_URL, {
    params: { visitUuid },
  });
  if (!raw) return null;
  return {
    uuid: raw.uuid ?? visitUuid,
    visitType: raw.visitType ?? '',
    startDateTime: raw.startDateTime ?? null,
    stopDateTime: raw.stopDateTime ?? null,
    admissionDetails: toIpdDetails(raw.admissionDetails),
    dischargeDetails: toIpdDetails(raw.dischargeDetails),
  };
};
