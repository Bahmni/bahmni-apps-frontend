import type { Encounter } from 'fhir/r4';
import {
  findOverlappingVisit,
  isEndBeforeStart,
  isFutureDay,
  toVisitPeriod,
} from '../addVisitUtils';

const NOW = new Date(2026, 5, 15, 10, 30); // 15 Jun 2026 local

const visit = (id: string, start?: string, end?: string): Encounter => ({
  resourceType: 'Encounter',
  id,
  status: 'finished',
  class: { code: 'AMB' },
  period: { start, end },
});

describe('isFutureDay', () => {
  it('treats today as not future and tomorrow as future', () => {
    expect(isFutureDay(new Date(2026, 5, 15, 23, 0), NOW)).toBe(false);
    expect(isFutureDay(new Date(2026, 5, 16, 0, 1), NOW)).toBe(true);
    expect(isFutureDay(new Date(2026, 5, 14), NOW)).toBe(false);
  });
});

describe('isEndBeforeStart', () => {
  it('compares by calendar day', () => {
    expect(isEndBeforeStart(new Date(2026, 5, 15), new Date(2026, 5, 14))).toBe(
      true,
    );
    expect(
      isEndBeforeStart(new Date(2026, 5, 15), new Date(2026, 5, 15, 23)),
    ).toBe(false);
    expect(isEndBeforeStart(new Date(2026, 5, 15))).toBe(false);
  });
});

describe('findOverlappingVisit', () => {
  it('ignores a closed visit that ended before the new start', () => {
    const existing = visit(
      'v1',
      '2020-01-01T00:00:00Z',
      '2020-01-05T00:00:00Z',
    );
    expect(
      findOverlappingVisit(
        [existing],
        new Date(2020, 1, 1),
        new Date(2020, 1, 10),
        NOW,
      ),
    ).toBeUndefined();
  });

  it('treats touching day bounds as an overlap', () => {
    const existing = visit(
      'v1',
      '2020-01-01T00:00:00Z',
      '2020-01-05T00:00:00Z',
    );
    expect(
      findOverlappingVisit(
        [existing],
        new Date(2020, 0, 5),
        new Date(2020, 0, 10),
        NOW,
      ),
    ).toBe(existing);
  });

  it('treats an open-ended visit as overlapping anything after it starts', () => {
    const existing = visit('v1', '2020-01-01T00:00:00Z');
    expect(
      findOverlappingVisit([existing], new Date(2026, 5, 15), undefined, NOW),
    ).toBe(existing);
  });

  it('treats an invalid existing end as open-ended', () => {
    const existing = visit('v1', '2020-01-01T00:00:00Z', 'not-a-date');
    expect(
      findOverlappingVisit([existing], new Date(2026, 5, 15), undefined, NOW),
    ).toBe(existing);
  });

  it('ignores a visit that starts after the new stop', () => {
    const existing = visit(
      'v1',
      '2026-07-01T00:00:00Z',
      '2026-07-05T00:00:00Z',
    );
    expect(
      findOverlappingVisit(
        [existing],
        new Date(2026, 5, 1),
        new Date(2026, 5, 10),
        NOW,
      ),
    ).toBeUndefined();
  });

  it('defaults an empty new end to now', () => {
    const existing = visit(
      'v1',
      '2026-06-15T00:00:00Z',
      '2026-06-15T00:00:00Z',
    );
    expect(
      findOverlappingVisit([existing], new Date(2026, 5, 15), undefined, NOW),
    ).toBe(existing);
  });
});

describe('toVisitPeriod', () => {
  it('truncates to local midnight and omits an empty end', () => {
    const period = toVisitPeriod(new Date(2026, 5, 15, 13, 45));
    expect(period).toEqual({
      start: new Date(2026, 5, 15).toISOString(),
    });
  });

  it('includes the end day when provided', () => {
    const period = toVisitPeriod(
      new Date(2026, 5, 10, 13, 45),
      new Date(2026, 5, 12, 8),
    );
    expect(period).toEqual({
      start: new Date(2026, 5, 10).toISOString(),
      end: new Date(2026, 5, 12).toISOString(),
    });
  });
});
