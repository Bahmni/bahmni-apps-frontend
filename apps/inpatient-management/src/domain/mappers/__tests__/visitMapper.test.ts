import { toActiveVisit, toVisitSummary } from '../visitMapper';

describe('toActiveVisit', () => {
  it('FR-DATA-019: maps the type name, the dates and the location', () => {
    expect(
      toActiveVisit({
        uuid: 'v1',
        startDatetime: '2026-01-01T10:00:00.000+0000',
        stopDatetime: null,
        visitType: { name: 'IPD' },
        location: { uuid: 'L1' },
      }),
    ).toEqual({
      uuid: 'v1',
      visitTypeName: 'IPD',
      startDatetime: '2026-01-01T10:00:00.000+0000',
      stopDatetime: null,
      locationUuid: 'L1',
    });
  });

  it('FR-DATA-019: the type name falls back to the display and missing fields are null', () => {
    expect(
      toActiveVisit({ uuid: 'v1', visitType: { display: 'Inpatient' } }),
    ).toEqual({
      uuid: 'v1',
      visitTypeName: 'Inpatient',
      startDatetime: null,
      stopDatetime: null,
      locationUuid: null,
    });
    expect(toActiveVisit({ uuid: 'v2' }).visitTypeName).toBeNull();
  });
});

describe('toVisitSummary', () => {
  it('BM-DATA-36: an empty body stays null', () => {
    expect(toVisitSummary(null, 'v1')).toBeNull();
  });

  it('DEF-DATA-07 / FR-DATA-022: maps the real property names and has no completion date', () => {
    expect(
      toVisitSummary(
        {
          uuid: 'v1',
          visitType: 'IPD',
          startDateTime: 1700000000000,
          stopDateTime: null,
          admissionDetails: {
            uuid: 'a',
            date: 1700000000000,
            provider: 'Dr X',
            notes: 'n',
          },
          dischargeDetails: null,
        },
        'v1',
      ),
    ).toEqual({
      uuid: 'v1',
      visitType: 'IPD',
      startDateTime: 1700000000000,
      stopDateTime: null,
      admissionDetails: {
        uuid: 'a',
        date: 1700000000000,
        provider: 'Dr X',
        notes: 'n',
      },
      dischargeDetails: null,
    });
  });

  it('FR-DATA-022: a summary with missing fields gets null defaults and the requested visit uuid', () => {
    expect(toVisitSummary({ admissionDetails: {} }, 'v9')).toEqual({
      uuid: 'v9',
      visitType: '',
      startDateTime: null,
      stopDateTime: null,
      admissionDetails: { uuid: '', date: null, provider: null, notes: null },
      dischargeDetails: null,
    });
  });
});
