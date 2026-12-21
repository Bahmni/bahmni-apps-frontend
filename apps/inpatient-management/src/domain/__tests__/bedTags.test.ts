import type { UserPrivilege } from '@bahmni/services';
import {
  EDIT_BED_TAGS_PRIVILEGE,
  GET_BED_TAGS_PRIVILEGE,
  GET_BEDS_PRIVILEGE,
} from '../../constants/app';
import type { BedTag, BedTagMap } from '../../types/bedTag';
import type { WardManagementMode } from '../adtAvailability';
import { canShowEditTagsAction } from '../bedSelection';
import {
  canEditBedTags,
  computeTagDelta,
  filterTagSuggestions,
  hasBedTagPrivileges,
  sortTagsByName,
} from '../bedTags';

// Fixtures of the legacy Jasmine spec (editTagsController.spec.js): Lost, Isolation, Strict Isolation.
const lost: BedTag = { id: 1, uuid: 'uuid-lost', name: 'Lost' };
const isolation: BedTag = { id: 2, uuid: 'uuid-isolation', name: 'Isolation' };
const strict: BedTag = {
  id: 3,
  uuid: 'uuid-strict',
  name: 'Strict Isolation',
};
const oxygen: BedTag = { id: 4, uuid: 'uuid-oxygen', name: 'Oxygen' };
const icu: BedTag = { id: 5, uuid: 'uuid-icu', name: 'ICU' };

const map = (uuid: string, bedTag: BedTag): BedTagMap => ({ uuid, bedTag });
const lostMap = map('map-lost', lost);
const isolationMap = map('map-isolation', isolation);

const privilege = (name: string): UserPrivilege => ({ uuid: name, name });

describe('filterTagSuggestions', () => {
  const all = [lost, isolation, strict, oxygen, icu];

  it.each(['', 's'])(
    'BM-TAG-12: %j has fewer than 2 characters, so nothing is suggested',
    (query) => {
      expect(filterTagSuggestions(all, [], query)).toEqual([]);
    },
  );

  it('BM-TAG-12: "st" suggests Lost and Strict Isolation (both contain "st"), sorted by name', () => {
    expect(filterTagSuggestions(all, [], 'st')).toEqual([lost, strict]);
  });

  it('BM-TAG-13: the match is a case-insensitive substring and the length is counted as typed, untrimmed (ND-052)', () => {
    expect(filterTagSuggestions(all, [], 'ISO')).toEqual([isolation, strict]);
    // "is " has a trailing space: 3 characters as typed, and no tag name contains it.
    expect(filterTagSuggestions(all, [], 'is ')).toEqual([]);
  });

  it('BM-TAG-14: a tag already in the draft is not suggested (identified by uuid)', () => {
    expect(filterTagSuggestions(all, [isolation], 'iso')).toEqual([strict]);
    expect(
      filterTagSuggestions(all, [{ ...isolation, name: 'Renamed' }], 'iso'),
    ).toEqual([strict]);
  });

  it('FR-TAG-006: duplicates of one uuid in the master list are suggested once', () => {
    expect(filterTagSuggestions([lost, { ...lost }], [], 'lo')).toEqual([lost]);
  });
});

describe('computeTagDelta', () => {
  it('FR-TAG-009: an added tag is in toAdd, a dropped tag has its map in toRemove, both can happen together', () => {
    expect(
      computeTagDelta([lostMap, isolationMap], [lost, isolation, strict]),
    ).toEqual({ toAdd: [strict], toRemove: [] });
    expect(computeTagDelta([lostMap, isolationMap], [isolation])).toEqual({
      toAdd: [],
      toRemove: [lostMap],
    });
    expect(
      computeTagDelta([lostMap, isolationMap], [isolation, strict]),
    ).toEqual({ toAdd: [strict], toRemove: [lostMap] });
  });

  it.each([
    ['BM-TAG-23: Lost removed then added back', [isolation, lost]],
    ['BM-TAG-24: Strict Isolation added then removed', [lost, isolation]],
  ])(
    '%s leaves the draft equal to the current maps, so there is no operation (history never matters)',
    (_title, draft) => {
      expect(computeTagDelta([lostMap, isolationMap], draft)).toEqual({
        toAdd: [],
        toRemove: [],
      });
    },
  );

  it('BM-TAG-39: every map of a removed tag is deleted (data anomaly: two maps of one tag)', () => {
    const twin = map('map-lost-2', lost);
    expect(computeTagDelta([lostMap, twin, isolationMap], [isolation])).toEqual(
      { toRemove: [lostMap, twin], toAdd: [] },
    );
  });

  it('FR-TAG-009: a tag the draft repeats is added once, and toAdd keeps the draft order', () => {
    expect(computeTagDelta([], [strict, lost, strict])).toEqual({
      toAdd: [strict, lost],
      toRemove: [],
    });
  });
});

describe('sortTagsByName', () => {
  it('DEF-TAG-13, BM-TAG-47: Isolation, Oxygen, ICU (the server order) become ICU, Isolation, Oxygen without mutating the input', () => {
    const input = [isolation, oxygen, icu];
    expect(sortTagsByName(input).map((tag) => tag.name)).toEqual([
      'ICU',
      'Isolation',
      'Oxygen',
    ]);
    expect(input).toEqual([isolation, oxygen, icu]);
  });
});

describe('canEditBedTags', () => {
  const privilegeStates: Array<[string, UserPrivilege[] | null]> = [
    ['null privileges (still loading or failed)', null],
    ['no privileges', []],
    ['other privileges only', [privilege(GET_BEDS_PRIVILEGE)]],
    ['Edit Bed Tags', [privilege(EDIT_BED_TAGS_PRIVILEGE)]],
  ];
  const modes: WardManagementMode[] = ['none', 'bed', 'patient'];

  it.each(privilegeStates)(
    'BM-TAG-01..06 (rule): %s: every route mode and bed state gives the same answer as the 004 predicate canShowEditTagsAction',
    (_name, privileges) => {
      modes.forEach((mode) => {
        [true, false].forEach((hasBed) => {
          const expected = canShowEditTagsAction({
            hasEditBedTagsPrivilege: (privileges ?? []).some(
              (item) => item.name === EDIT_BED_TAGS_PRIVILEGE,
            ),
            selectedBed: hasBed
              ? {
                  bedId: 1,
                  bedNumber: 'B1',
                  status: 'AVAILABLE',
                  wardUuid: 'w',
                  wardName: 'W',
                  roomName: 'R',
                }
              : null,
            mode,
          });
          expect(canEditBedTags(privileges, mode === 'bed', hasBed)).toBe(
            expected,
          );
        });
      });
    },
  );
});

describe('hasBedTagPrivileges', () => {
  const edit = privilege(EDIT_BED_TAGS_PRIVILEGE);
  const getTags = privilege(GET_BED_TAGS_PRIVILEGE);
  const getBeds = privilege(GET_BEDS_PRIVILEGE);

  // The rows with `Edit Bed Tags` but a missing read privilege are proven through the UI (EditBedTags.test.tsx);
  // these are the branches the UI cannot reach (the control is hidden first) plus the all-granted case.
  it.each([
    ['all three (matrix row 4)', [edit, getTags, getBeds], true],
    ['no Edit Bed Tags (matrix row 5)', [getTags, getBeds], false],
    ['null privileges', null, false],
  ])('BM-TAG-46 (rule): %s -> %s', (_row, privileges, expected) => {
    expect(hasBedTagPrivileges(privileges)).toBe(expected);
  });
});
