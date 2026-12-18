import type { ActiveVisit, VisitSummary } from '../services/visit/models';

/** The LAST visit, the one the ADT flows work on (legacy `_.last`, FR-DATA-020). */
export const pickVisitForAdt = (visits: ActiveVisit[]): ActiveVisit | null =>
  visits[visits.length - 1] ?? null;

/** The FIRST visit at a location, used by the dashboard link; `null` when there is none (FR-DATA-020). */
export const pickVisitAtLocation = (
  visits: ActiveVisit[],
  visitLocationUuid: string | undefined,
): ActiveVisit | null =>
  visits.find((visit) => visit.locationUuid === visitLocationUuid) ?? null;

/**
 * The visit an ADT action works on: the LAST visit at the login visit location, `null` when none is there, and
 * the last visit overall when the location is unknown (FR-DATA-020).
 */
export const pickAdtVisit = (
  visits: ActiveVisit[],
  visitLocationUuid: string | undefined,
): ActiveVisit | null =>
  visitLocationUuid === undefined
    ? pickVisitForAdt(visits)
    : pickVisitForAdt(
        visits.filter((visit) => visit.locationUuid === visitLocationUuid),
      );

export const isVisitOpen = (summary: VisitSummary): boolean =>
  (summary.stopDateTime ?? null) === null;

export const isAdmitted = (summary: VisitSummary): boolean =>
  !!summary.admissionDetails?.uuid;

export const isDischarged = (summary: VisitSummary): boolean =>
  !!summary.dischargeDetails?.uuid;
