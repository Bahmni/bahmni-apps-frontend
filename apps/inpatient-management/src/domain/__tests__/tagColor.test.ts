import { DEFAULT_BED_TAG_COLOR } from '../../constants/data';
import type { BedTagMap } from '../../services/bedTag/models';
import { resolveBedTagColor, sortTagMapsByName } from '../tagColor';

const tagMap = (name: string, id = 1): BedTagMap => ({
  uuid: `map-${name}`,
  bedTag: { id, uuid: `tag-${name}`, name },
});

const english: Record<string, string> = {
  LOST_KEY: 'Lost',
  MULTI_TAG: 'MultiTag',
};
const translateEn = (key: string) => english[key] ?? key;

describe('resolveBedTagColor', () => {
  it('DEF-DATA-23 / BM-DATA-15 / BM-DATA-19: a single tag matches by its English name whatever the UI language, the same frozen input gives the same colour twice and is untouched', () => {
    const tags = Object.freeze([Object.freeze(tagMap('Lost'))]) as BedTagMap[];
    const colors = Object.freeze([
      Object.freeze({ name: 'LOST_KEY', color: '#f00' }),
    ]) as never;

    expect(resolveBedTagColor(tags, colors, translateEn)).toBe('#f00');
    expect(resolveBedTagColor(tags, colors, translateEn)).toBe('#f00');
  });

  it('BM-DATA-16 / BM-DATA-51: two tags take the MultiTag colour by key or by a renamed key whose English text is MultiTag', () => {
    const tags = [tagMap('Lost', 1), tagMap('Oxygen', 2)];

    expect(
      resolveBedTagColor(
        tags,
        [{ name: 'MULTITAG_KEY', color: '#0f0' }],
        translateEn,
      ),
    ).toBe('#0f0');
    expect(
      resolveBedTagColor(
        tags,
        [{ name: 'MULTI_TAG', color: '#0f0' }],
        translateEn,
      ),
    ).toBe('#0f0');
    expect(
      resolveBedTagColor(
        tags,
        [
          { name: 'MULTITAG_KEY', color: '#111' },
          { name: 'MULTI_TAG', color: '#0f0' },
        ],
        translateEn,
      ),
    ).toBe('#0f0');
  });

  it('BM-DATA-17 / BM-DATA-18: no matching entry gives the default colour, and no tags give no colour', () => {
    expect(
      resolveBedTagColor(
        [tagMap('Lost', 1), tagMap('Oxygen', 2)],
        [{ name: 'LOST_KEY', color: '#f00' }],
        translateEn,
      ),
    ).toBe(DEFAULT_BED_TAG_COLOR);
    expect(
      resolveBedTagColor(
        [tagMap('Oxygen')],
        [{ name: 'LOST_KEY', color: '#f00' }],
        translateEn,
      ),
    ).toBe('#D3D3D3');
    expect(
      resolveBedTagColor(
        [],
        [{ name: 'LOST_KEY', color: '#f00' }],
        translateEn,
      ),
    ).toBeUndefined();
  });
});

describe('sortTagMapsByName', () => {
  it('DEF-DATA-04 / BM-DATA-20: tags render by name, not in the server Set order, and the input is not mutated', () => {
    const input = [tagMap('Zeta', 1), tagMap('Alpha', 2)];

    expect(sortTagMapsByName(input).map((map) => map.bedTag.name)).toEqual([
      'Alpha',
      'Zeta',
    ]);
    expect(input.map((map) => map.bedTag.name)).toEqual(['Zeta', 'Alpha']);
  });

  it('FR-DATA-009: tags with the same name keep a stable order by id', () => {
    const sorted = sortTagMapsByName([tagMap('Lost', 7), tagMap('lost', 2)]);

    expect(sorted.map((map) => map.bedTag.id)).toEqual([2, 7]);
  });
});
