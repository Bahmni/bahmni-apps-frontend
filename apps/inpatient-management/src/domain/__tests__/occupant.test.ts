import type { BedDetails } from '../../types/bed';
import { getOccupantIdentifier, isBedOccupiedForAssignment } from '../occupant';

const bed = (patients: BedDetails['patients']): BedDetails => ({
  bedId: 1,
  bedNumber: 'B1',
  bedTypeName: null,
  roomName: 'R1',
  wardUuid: 'w1',
  wardName: 'Ward',
  physicalLocationUuid: 'r1',
  patients,
});

const patient = (identifier: string | null) => ({
  uuid: 'p1',
  identifier,
  name: 'Jane Doe',
  gender: null,
  age: null,
});

describe('getOccupantIdentifier', () => {
  it('DEF-ADMIT-19, BM-ADMIT-27, DEF-DATA-12 / BM-DATA-48: takes the identifier, else the display text before the first separator, and never mutates the patient', () => {
    const fromDisplay = Object.freeze({
      identifier: null,
      display: 'IQ201 - Jane',
    });

    expect(getOccupantIdentifier(fromDisplay)).toBe('IQ201');
    expect(
      getOccupantIdentifier({ identifier: 'IQ9', display: 'IQ201 - Jane' }),
    ).toBe('IQ9');
    expect(
      getOccupantIdentifier({ identifier: '', display: 'Jane Doe' }),
    ).toBeNull();
    expect(getOccupantIdentifier(undefined)).toBeNull();
    expect(fromDisplay.identifier).toBeNull();
  });
});

describe('isBedOccupiedForAssignment', () => {
  it('BM-DATA-47 / BM-DATA-66: a bed with a patient is blocked with its identifier; an empty bed is free unless the layout says OCCUPIED', () => {
    expect(isBedOccupiedForAssignment(bed([patient('IQ201')]))).toEqual({
      blocked: true,
      occupantIdentifier: 'IQ201',
    });
    expect(isBedOccupiedForAssignment(bed([]))).toEqual({
      blocked: false,
      occupantIdentifier: null,
    });
    expect(isBedOccupiedForAssignment(bed([]), 'AVAILABLE').blocked).toBe(
      false,
    );
  });

  it('DEF-ADMIT-19, BM-ADMIT-27: a patient whose display had no separator (identifier null, only the name "IQ201") is named by that text, as legacy display.split(" - ")[0] does', () => {
    const bare = { ...patient(null), name: 'IQ201' };

    expect(isBedOccupiedForAssignment(bed([bare]))).toEqual({
      blocked: true,
      occupantIdentifier: 'IQ201',
    });
  });

  it('DEF-DATA-14 / BM-DATA-66: an empty fresh bed whose layout status is OCCUPIED is still blocked, with no occupant', () => {
    expect(isBedOccupiedForAssignment(bed([]), 'OCCUPIED')).toEqual({
      blocked: true,
      occupantIdentifier: null,
    });
  });

  it('DEF-DATA-14 / BM-DATA-47: a bed that could not be read (null) is blocked, fail safe', () => {
    expect(isBedOccupiedForAssignment(null)).toEqual({
      blocked: true,
      occupantIdentifier: null,
    });
  });
});
