import {
  getReadmissionNote,
  hasVisitConflict,
  resolveAdmitBranch,
} from '../admitBranch';
import { ipdDetailsFixture, visitSummaryFixture } from './admitFixtures';

describe('hasVisitConflict', () => {
  it('BM-ADMIT-20, BM-ADMIT-11, BM-ADMIT-21: no conflict for the default type or for no visit; any other visit type name is a conflict', () => {
    expect(hasVisitConflict(visitSummaryFixture(), 'IPD')).toBe(false);
    expect(hasVisitConflict(null, 'IPD')).toBe(false);
    expect(
      hasVisitConflict(visitSummaryFixture({ visitType: 'OPD' }), 'IPD'),
    ).toBe(true);
    expect(
      hasVisitConflict(visitSummaryFixture({ visitType: 'Mystery' }), 'IPD'),
    ).toBe(true);
  });
});

describe('resolveAdmitBranch (FR-ADMIT-009 decision table)', () => {
  it.each([
    [
      'BM-ADMIT-20: no conflict opens the summary for a plain admit whatever the switches say',
      { conflict: false, hideStartNewVisitPopUp: true, autoConvert: true },
      { dialog: 'summary', branch: 'plain', infoToastAfterConvert: false },
    ],
    [
      'BM-ADMIT-17: hide converts silently at confirm',
      { conflict: true, hideStartNewVisitPopUp: true, autoConvert: false },
      { dialog: 'summary', branch: 'convert', infoToastAfterConvert: false },
    ],
    [
      'BM-ADMIT-19: hide wins over auto-convert',
      { conflict: true, hideStartNewVisitPopUp: true, autoConvert: true },
      { dialog: 'summary', branch: 'convert', infoToastAfterConvert: false },
    ],
    [
      'BM-ADMIT-18: auto-convert converts at confirm and asks for the toast after success',
      { conflict: true, hideStartNewVisitPopUp: false, autoConvert: true },
      { dialog: 'summary', branch: 'convert', infoToastAfterConvert: true },
    ],
    [
      'BM-ADMIT-13: with both switches off the Visit-change dialog opens first',
      { conflict: true, hideStartNewVisitPopUp: false, autoConvert: false },
      { dialog: 'visit-change', branch: 'plain', infoToastAfterConvert: false },
    ],
  ])('%s', (_title, switches, decision) => {
    expect(resolveAdmitBranch(switches)).toEqual(decision);
  });
});

describe('getReadmissionNote', () => {
  it('DEF-ADMIT-20, DEF-ADMIT-23, BM-ADMIT-12, BM-ADMIT-56: a discharged visit and an admitted bed-less patient get a note; anything else none', () => {
    const discharged = visitSummaryFixture({
      admissionDetails: ipdDetailsFixture('a'),
      dischargeDetails: ipdDetailsFixture('d'),
    });
    const admitted = visitSummaryFixture({
      admissionDetails: ipdDetailsFixture('a'),
    });
    expect(getReadmissionNote(discharged, false)).toBe('discharged');
    expect(getReadmissionNote(admitted, false)).toBe('alreadyAdmitted');
    expect(getReadmissionNote(admitted, true)).toBeNull();
    expect(getReadmissionNote(visitSummaryFixture(), false)).toBeNull();
    expect(getReadmissionNote(null, false)).toBeNull();
  });
});
