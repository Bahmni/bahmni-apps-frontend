import {
  getAdtInvalidationKeys,
  getTagEditInvalidationKeys,
  inpatientKeys,
} from '../queryKeys';

describe('inpatientKeys', () => {
  it.each([
    ['bedTags', inpatientKeys.bedTags(), ['inpatient', 'bedTags']],
    [
      'encounterConfig',
      inpatientKeys.encounterConfig(),
      ['inpatient', 'encounterConfig'],
    ],
    // Outside the `queue` prefix on purpose: a bed assignment must not refetch the queue definitions.
    ['queueConfig', inpatientKeys.queueConfig(), ['inpatient', 'queueConfig']],
    [
      'adtNotesConcept',
      inpatientKeys.adtNotesConcept('Adt Notes'),
      ['inpatient', 'adtNotesConcept', 'Adt Notes'],
    ],
  ])(
    'FR-DATA-029: the registry key %s is exactly the one the later specs rely on',
    (_name, actual, expected) => {
      expect(actual).toEqual(expected);
    },
  );

  it('FR-DATA-029: the patient bed key gains the visit only when one is given', () => {
    expect(inpatientKeys.patientBed('p1')).toEqual([
      'inpatient',
      'patientBed',
      'p1',
    ]);
    expect(inpatientKeys.patientBed('p1', 'v1')).toEqual([
      'inpatient',
      'patientBed',
      'p1',
      'v1',
    ]);
  });
});

describe('getAdtInvalidationKeys', () => {
  it('BM-DATA-56: returns exactly the ADT key set for known wards, beds and rooms and never the tag master data or queue definitions', () => {
    const keys = getAdtInvalidationKeys({
      patientUuid: 'p',
      wardUuids: ['w1', 'w2'],
      bedIds: [3, 4],
      roomNames: ['R1'],
    });

    expect(keys).toEqual([
      ['inpatient', 'queue'],
      ['inpatient', 'wards'],
      ['inpatient', 'ward', 'w1'],
      ['inpatient', 'ward', 'w2'],
      ['inpatient', 'roomList', 'R1'],
      ['inpatient', 'patientBed', 'p'],
      ['inpatient', 'bed', 3],
      ['inpatient', 'bed', 4],
      ['inpatient', 'visit', 'p'],
      ['inpatient', 'visits', 'p'],
    ]);
  });

  it('BM-DATA-56: an unknown ward (null) invalidates the whole ward prefix, and no room names invalidates the whole room list prefix', () => {
    const keys = getAdtInvalidationKeys({
      patientUuid: 'p',
      wardUuids: ['w1', null],
      bedIds: [],
    });

    expect(keys).toContainEqual(['inpatient', 'ward']);
    expect(keys).toContainEqual(['inpatient', 'ward', 'w1']);
    expect(keys).toContainEqual(['inpatient', 'roomList']);
  });
});

describe('getTagEditInvalidationKeys', () => {
  it('BM-DATA-56: a tag edit invalidates the ward detail and the room lists only', () => {
    expect(getTagEditInvalidationKeys('w1')).toEqual([
      ['inpatient', 'ward', 'w1'],
      ['inpatient', 'roomList'],
    ]);
  });
});
