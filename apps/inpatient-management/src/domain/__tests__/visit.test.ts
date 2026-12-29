import type { ActiveVisit, VisitSummary } from '../../types/visit';
import {
  isAdmitted,
  isDischarged,
  isVisitOpen,
  pickAdtVisit,
  pickVisitAtLocation,
  pickVisitForAdt,
} from '../visit';

const visit = (uuid: string, locationUuid: string | null): ActiveVisit => ({
  uuid,
  visitTypeName: 'IPD',
  startDatetime: null,
  stopDatetime: null,
  locationUuid,
});

describe('visit selection', () => {
  const [v1, v2, v3] = [
    visit('v1', 'L1'),
    visit('v2', 'L2'),
    visit('v3', 'L1'),
  ];

  it('BM-DATA-35: the ADT visit is the last, the dashboard visit the first at a location, null when there is none', () => {
    expect(pickVisitForAdt([v1, v2])).toBe(v2);
    expect(pickVisitForAdt([])).toBeNull();
    expect(pickVisitAtLocation([v1, v2, v3], 'L1')).toBe(v1);
    expect(pickVisitAtLocation([v1, v2], 'L9')).toBeNull();
  });

  it('DEF-ADMIT-14, BM-ADMIT-48, BM-DATA-65: the ADT visit is the last at the login visit location (the first of two visits at different locations when it is the only one there), null when none is there, the last overall when the location is unknown', () => {
    expect(pickAdtVisit([v1, v2], 'L1')).toBe(v1);
    expect(pickAdtVisit([v1, v2, v3], 'L1')).toBe(v3);
    expect(pickAdtVisit([v1, v2, v3], 'L9')).toBeNull();
    expect(pickAdtVisit([v1, v2, v3], undefined)).toBe(v3);
  });
});

describe('visit summary state', () => {
  const summary = (overrides: Partial<VisitSummary>): VisitSummary => ({
    uuid: 'v1',
    visitType: 'IPD',
    startDateTime: 1,
    stopDateTime: null,
    admissionDetails: null,
    dischargeDetails: null,
    ...overrides,
  });

  it('BM-DATA-37: an open admitted visit is open, admitted and not discharged', () => {
    const open = summary({
      admissionDetails: { uuid: 'a', date: null, provider: null, notes: null },
    });

    expect(isVisitOpen(open)).toBe(true);
    expect(isAdmitted(open)).toBe(true);
    expect(isDischarged(open)).toBe(false);
  });

  it('BM-DATA-37: a stopped visit with discharge details is closed and discharged', () => {
    const closed = summary({
      stopDateTime: 1700000000000,
      dischargeDetails: { uuid: 'd', date: null, provider: null, notes: null },
    });

    expect(isVisitOpen(closed)).toBe(false);
    expect(isDischarged(closed)).toBe(true);
    expect(isAdmitted(closed)).toBe(false);
  });
});
