import type {
  IpdDetailsResponse,
  OpenVisitResponse,
  VisitSummaryResponse,
} from '@bahmni/services';
import type { ActiveVisit, IpdDetails, VisitSummary } from '../../types/visit';

export const toIpdDetails = (
  raw: IpdDetailsResponse | null | undefined,
): IpdDetails | null =>
  raw
    ? {
        uuid: raw.uuid ?? '',
        date: raw.date ?? null,
        provider: raw.provider ?? null,
        notes: raw.notes ?? null,
      }
    : null;

export const toActiveVisit = (raw: OpenVisitResponse): ActiveVisit => ({
  uuid: raw.uuid,
  visitTypeName: raw.visitType?.name ?? raw.visitType?.display ?? null,
  startDatetime: raw.startDatetime ?? null,
  stopDatetime: raw.stopDatetime ?? null,
  locationUuid: raw.location?.uuid ?? null,
});

/** The summary of a visit with null defaults; `null` stays `null` (an empty body). */
export const toVisitSummary = (
  raw: VisitSummaryResponse | null,
  visitUuid: string,
): VisitSummary | null =>
  raw
    ? {
        uuid: raw.uuid ?? visitUuid,
        visitType: raw.visitType ?? '',
        startDateTime: raw.startDateTime ?? null,
        stopDateTime: raw.stopDateTime ?? null,
        admissionDetails: toIpdDetails(raw.admissionDetails),
        dischargeDetails: toIpdDetails(raw.dischargeDetails),
      }
    : null;
