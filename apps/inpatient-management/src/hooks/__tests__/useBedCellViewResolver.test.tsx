import { renderHook } from '@testing-library/react';
import {
  availableBed,
  occupiedBed,
  patientRef,
  setTestLanguage,
  tagMap,
} from '../../pages/__tests__/bedPageFixtures';
import type { ColorForTag } from '../../providers/inpatientConfig/models';
import type { BedLayoutItem } from '../../types/ward';
import { useBedCellViewResolver } from '../useBedCellViewResolver';

const viewOf = (
  bed: BedLayoutItem,
  { isCurrent = false, colorForTags = [] as ColorForTag[] } = {},
) =>
  renderHook(() => useBedCellViewResolver(colorForTags)).result.current(
    bed,
    isCurrent,
  );

describe('useBedCellViewResolver', () => {
  it('BM-BED-03: an occupied bed shows its identifier, or the word "Occupied" without one, with matching accessible names', () => {
    const withId = viewOf(
      occupiedBed(2, patientRef('P2', { identifier: 'ABC200002' })),
    );
    expect(withId.statusText).toBe('ABC200002');
    expect(withId.accessibleName).toBe('Bed G2, occupied by patient ABC200002');

    const withoutId = viewOf(
      occupiedBed(2, patientRef('P2', { identifier: null })),
    );
    expect(withoutId.statusText).toBe('Occupied');
    expect(withoutId.accessibleName).toBe('Bed G2, occupied');
  });

  it('FR-BED-002: an occupied bed that has no patient record still reads "Occupied"', () => {
    const view = viewOf(occupiedBed(9, null));
    expect(view.statusText).toBe('Occupied');
    expect(view.accessibleName).toBe('Bed G9, occupied');
  });

  it('DEF-BED-01, BM-BED-04: available and occupied differ by text and accessible name, and an untagged bed has no tag colour', () => {
    const free = viewOf(availableBed(1));
    expect(free).toMatchObject({
      isOccupied: false,
      bedNumber: 'G1',
      statusText: 'Available',
      accessibleName: 'Bed G1, available',
      tagColor: null,
      hasTagFill: false,
    });

    const taken = viewOf(
      occupiedBed(2, patientRef('P2', { identifier: 'ABC200002' })),
    );
    expect(taken).toMatchObject({ isOccupied: true, hasTagFill: false });
    expect(taken.statusText).not.toBe('Available');
  });

  it('BM-BED-26: more than one occupant marks a conflict and adds the conflict suffix to the accessible name', () => {
    const view = viewOf(occupiedBed(5, patientRef('P5'), { occupantCount: 2 }));
    expect(view.isConflict).toBe(true);
    expect(view.accessibleName).toMatch(
      /More than one patient is assigned to this bed/,
    );
  });

  it('DEF-BED-05, BM-BED-16: the current bed adds the current-bed suffix to the accessible name', () => {
    const view = viewOf(availableBed(1), { isCurrent: true });
    expect(view.accessibleName).toMatch(/Current bed of the selected patient/);
  });

  describe('tags', () => {
    const lost = [{ name: 'LOST_KEY', color: '#ff0000' }];

    afterEach(async () => {
      await setTestLanguage('en');
    });

    it('DEF-BED-03, BM-BED-06: a tagged available bed takes the configured colour with a readable tone, keeps its status text and names the tag', () => {
      const view = viewOf(availableBed(1, { bedTagMaps: [tagMap('Lost')] }), {
        colorForTags: lost,
      });

      expect(view.accessibleName).toMatch(/Tags: Lost$/);
      expect(view.statusText).toBe('Available');
      expect(view).toMatchObject({
        tagColor: '#ff0000',
        hasTagFill: true,
        tone: 'dark',
      });
    });

    it('DEF-BED-07, BM-BED-07: in a Spanish UI a tag still matches the configured key by its English text', async () => {
      await setTestLanguage('es');
      const view = viewOf(availableBed(1, { bedTagMaps: [tagMap('Lost')] }), {
        colorForTags: lost,
      });

      expect(view.tagColor).toBe('#ff0000');
    });

    it('a configured colour that is not a safe CSS colour is replaced by the default grey', () => {
      const view = viewOf(availableBed(1, { bedTagMaps: [tagMap('Lost')] }), {
        colorForTags: [{ name: 'LOST_KEY', color: 'url(javascript:void(0))' }],
      });

      expect(view.tagColor).toBe('#D3D3D3');
    });

    it('DEF-BED-28, BM-BED-61: a tagged occupied bed keeps its occupied look and identifier and carries the tag colour for the marker; the same bed available gets the grey fill', () => {
      const tagged = { bedTagMaps: [tagMap('Isolation')] };
      const occupied = viewOf(
        occupiedBed(2, patientRef('P2', { identifier: 'ABC200002' }), tagged),
      );
      expect(occupied.accessibleName).toMatch(/Tags: Isolation$/);
      expect(occupied.statusText).toBe('ABC200002');
      expect(occupied).toMatchObject({
        tagColor: '#D3D3D3',
        hasTagFill: false,
      });

      const available = viewOf(availableBed(2, tagged));
      expect(available).toMatchObject({
        tagColor: '#D3D3D3',
        hasTagFill: true,
        tone: 'dark',
      });
    });
  });
});
