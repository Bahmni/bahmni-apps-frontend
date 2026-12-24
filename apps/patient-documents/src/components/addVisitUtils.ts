import { startOfDay } from 'date-fns';
import type { Encounter, Period } from 'fhir/r4';

// Visit dates are day-granular (legacy compared DateUtil.getDate values), so every comparison
// truncates to local midnight.
const dayStart = (value: Date): number => startOfDay(value).getTime();

const dayStartOf = (value: string | undefined): number | undefined => {
  if (!value) {
    return undefined;
  }
  const time = dayStart(new Date(value));
  return Number.isNaN(time) ? undefined : time;
};

export const isFutureDay = (date: Date, now: Date = new Date()): boolean =>
  dayStart(date) > dayStart(now);

export const isEndBeforeStart = (start: Date, end?: Date): boolean =>
  !!end && dayStart(end) < dayStart(start);

/**
 * Legacy rule: an existing visit overlaps when it starts on/before the new stop and either it is
 * still open or it ends on/after the new start. An empty new end means "now" (legacy default).
 */
export const findOverlappingVisit = (
  visits: Encounter[],
  start: Date,
  end?: Date,
  now: Date = new Date(),
): Encounter | undefined => {
  const newStart = dayStart(start);
  const newStop = dayStart(end ?? now);
  return visits.find((visit) => {
    const existingStart = dayStartOf(visit.period?.start);
    if (existingStart === undefined) {
      return false;
    }
    const existingStop = dayStartOf(visit.period?.end);
    return (
      existingStart <= newStop &&
      (existingStop === undefined || newStart <= existingStop)
    );
  });
};

export const toVisitPeriod = (start: Date, end?: Date): Period => ({
  start: new Date(dayStart(start)).toISOString(),
  ...(end && { end: new Date(dayStart(end)).toISOString() }),
});
