import { DEFAULT_BED_TAG_COLOR } from '../../constants/data';
import type { BedTagMap } from '../../types/bedTag';
import {
  getTagTextTone,
  resolveBedTagColor,
  sortTagMapsByName,
} from '../tagColor';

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
  it('DEF-DATA-23 / DEF-BED-03 / BM-DATA-15 / BM-DATA-19: a single tag matches by its English name whatever the UI language, the same frozen input gives the same colour twice and is untouched', () => {
    const tags = Object.freeze([Object.freeze(tagMap('Lost'))]) as BedTagMap[];
    const colors = Object.freeze([
      Object.freeze({ name: 'LOST_KEY', color: '#f00' }),
    ]) as never;

    expect(resolveBedTagColor(tags, colors, translateEn)).toBe('#f00');
    expect(resolveBedTagColor(tags, colors, translateEn)).toBe('#f00');
  });

  it('DEF-BED-07 / BM-BED-07 / BM-DATA-16 / BM-DATA-51: two tags take the MultiTag colour by key or by a renamed key whose English text is MultiTag', () => {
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

describe('getTagTextTone', () => {
  it('DEF-BED-08, BM-BED-65: the text tone chosen for the default grey reaches 4.5:1 where the legacy white text does not', () => {
    // WCAG 2.x relative luminance of `#rrggbb`; `#161616` is the Bahmni --cds-text-primary (docs/design/004-bed-management.md §4).
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((index) => {
        const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
        return channel <= 0.03928
          ? channel / 12.92
          : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [light, dark] = [luminance(a), luminance(b)].sort().reverse();
      return (light + 0.05) / (dark + 0.05);
    };

    expect(getTagTextTone(DEFAULT_BED_TAG_COLOR)).toBe('dark');
    // Orange sits between the old 0.5 threshold and the contrast crossover: white text would be about 2.5:1.
    expect(getTagTextTone('#ff8000')).toBe('dark');
    expect(contrast('#161616', '#ff8000')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#ffffff', '#ff8000')).toBeLessThan(4.5);
    expect(contrast('#161616', DEFAULT_BED_TAG_COLOR)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast('#ffffff', DEFAULT_BED_TAG_COLOR)).toBeLessThan(4.5);
  });
});
