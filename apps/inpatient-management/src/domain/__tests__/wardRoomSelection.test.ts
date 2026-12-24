import { INPATIENT_ROUTES, buildBedsPath } from '../../constants/routes';
import type { BedDetails } from '../../types/bed';
import type { Room } from '../../types/ward';
import {
  buildBedsSearch,
  deriveBedWardContext,
  findSelectedRoom,
  getPathAfterWardRoomChange,
  getWardTotals,
  readWardRoomParams,
  resolveWardRoomSelection,
} from '../wardRoomSelection';

const read = (search: string) =>
  readWardRoomParams(new URLSearchParams(search));

const bed = (overrides: Partial<BedDetails> = {}): BedDetails => ({
  bedId: 9,
  bedNumber: 'G5',
  bedTypeName: null,
  roomName: 'Room-1',
  wardUuid: 'W1',
  wardName: 'General Ward',
  physicalLocationUuid: 'L1',
  patients: [],
  ...overrides,
});

describe('readWardRoomParams', () => {
  it.each([
    ['?ward=W1&room=Room-1', { ward: 'W1', room: 'Room-1' }],
    ['?ward=W1', { ward: 'W1', room: null }],
    ['?ward=&room=Room-1', { ward: null, room: null }],
    ['?room=Room-1', { ward: null, room: null }],
    ['?ward=W1&room=', { ward: 'W1', room: null }],
    ['', { ward: null, room: null }],
  ])(
    'BM-WARD-11, BM-WARD-12: %s reads as %j (empty is absent, room without ward is ignored)',
    (search, expected) => {
      expect(read(search)).toEqual(expected);
    },
  );

  it('FR-WARD-008: matching is exact and case-sensitive, values are decoded', () => {
    expect(read('?ward=w1&room=A%26B')).toEqual({ ward: 'w1', room: 'A&B' });
  });
});

describe('resolveWardRoomSelection', () => {
  const context = { wardUuid: 'W1', roomName: 'Room-1' };

  it.each([
    [
      'DEF-WARD-17 / BM-WARD-41, BM-WARD-11: ward and room of the URL stay effective without any context (a patient without a bed has none)',
      { ward: 'W1', room: 'Room-1' },
      null,
      { wardUuid: 'W1', roomName: 'Room-1', source: 'params' },
    ],
    [
      'BM-WARD-15: no params, the bed context supplies ward and room',
      { ward: null, room: null },
      context,
      { wardUuid: 'W1', roomName: 'Room-1', source: 'bedContext' },
    ],
    [
      'BM-WARD-16: params win over the context',
      { ward: 'W2', room: 'R2' },
      context,
      { wardUuid: 'W2', roomName: 'R2', source: 'params' },
    ],
    [
      'BM-WARD-18: the ward param equals the context ward, the room comes from the context',
      { ward: 'W1', room: null },
      context,
      { wardUuid: 'W1', roomName: 'Room-1', source: 'params' },
    ],
    [
      'BM-WARD-18: patient without a bed (no context) preselects nothing',
      { ward: null, room: null },
      null,
      { wardUuid: null, roomName: null, source: 'none' },
    ],
    [
      'FR-WARD-009: an empty context ward is no context',
      { ward: null, room: null },
      { wardUuid: null, roomName: 'Room-1' },
      { wardUuid: null, roomName: null, source: 'none' },
    ],
  ])('%s', (_title, params, ctx, expected) => {
    expect(resolveWardRoomSelection(params, ctx)).toEqual(expected);
  });

  it('DEF-WARD-16 / BM-WARD-17: a ward param of another ward never takes the bed room of the context ward', () => {
    expect(
      resolveWardRoomSelection({ ward: 'W2', room: null }, context),
    ).toEqual({ wardUuid: 'W2', roomName: null, source: 'params' });
  });
});

describe('deriveBedWardContext', () => {
  const wardUuids = new Set(['W1', 'E']);

  it('BM-WARD-15: the ward of the bed and its room are the context when the ward is listed', () => {
    expect(deriveBedWardContext(bed(), wardUuids)).toEqual({
      wardUuid: 'W1',
      roomName: 'Room-1',
    });
  });

  it('DEF-WARD-18 / BM-WARD-42: a bed mapped directly on the ward resolves to that ward through its physical location', () => {
    expect(
      deriveBedWardContext(
        bed({
          wardUuid: 'H',
          physicalLocationUuid: 'E',
          roomName: 'Emergency Ward',
        }),
        wardUuids,
      ),
    ).toEqual({ wardUuid: 'E', roomName: 'Emergency Ward' });
  });

  it('FR-WARD-027: a ward in neither place keeps the bed ward so the not-found state shows', () => {
    expect(
      deriveBedWardContext(
        bed({ wardUuid: 'X', physicalLocationUuid: 'Y' }),
        wardUuids,
      ),
    ).toEqual({ wardUuid: 'X', roomName: 'Room-1' });
  });

  it.each([
    ['no bed', null, wardUuids],
    ['ward list not loaded', bed(), new Set<string>()],
  ])('FR-WARD-027: %s gives no context', (_title, value, set) => {
    expect(deriveBedWardContext(value, set)).toBeNull();
  });

  it('a bed without a room or ward gives null parts', () => {
    expect(
      deriveBedWardContext(
        bed({ wardUuid: null, physicalLocationUuid: null, roomName: null }),
        wardUuids,
      ),
    ).toEqual({ wardUuid: null, roomName: null });
  });
});

describe('buildBedsSearch', () => {
  it('BM-WARD-08 / BM-BED-18: a ward change removes room and bed', () => {
    const current = new URLSearchParams('?ward=W1&room=Room-1&bed=7');
    expect(buildBedsSearch(current, { ward: 'W2' })).toBe('?ward=W2');
  });

  it('BM-WARD-09, BM-WARD-40, BM-BED-18: a room change keeps the ward and removes bed', () => {
    const current = new URLSearchParams('?ward=W&room=R&bed=7');
    expect(buildBedsSearch(current, { ward: 'W', room: 'R2' })).toBe(
      '?ward=W&room=R2',
    );
  });

  it('FR-WARD-005: a room-only change leaves the ward as it is', () => {
    const current = new URLSearchParams('?ward=W&room=R&bed=7');
    expect(buildBedsSearch(current, { room: 'R2' })).toBe('?ward=W&room=R2');
  });

  it('BM-WARD-21: unrelated params are preserved', () => {
    const current = new URLSearchParams('?foo=1&ward=W1');
    expect(buildBedsSearch(current, { ward: 'W2' })).toBe('?foo=1&ward=W2');
  });

  it('a ward change that also gives a room keeps that room', () => {
    expect(
      buildBedsSearch(new URLSearchParams('?room=old'), {
        ward: 'W2',
        room: 'new',
      }),
    ).toBe('?ward=W2&room=new');
  });

  it('a null ward removes the ward and the room, an empty result is an empty string', () => {
    expect(
      buildBedsSearch(new URLSearchParams('?ward=W&room=R&bed=1'), {
        ward: null,
      }),
    ).toBe('');
  });

  it('BM-WARD-35, FR-WARD-023: a room name with special characters round-trips unchanged', () => {
    const name = 'A&B #1 100% + ñ';
    const search = buildBedsSearch(new URLSearchParams(), {
      ward: 'W1',
      room: name,
    });
    expect(search).not.toContain(' ');
    expect(search).not.toContain('#');
    expect(read(search)).toEqual({ ward: 'W1', room: name });
  });
});

describe('getPathAfterWardRoomChange', () => {
  it('FR-WARD-007: the bed route is left for the beds route', () => {
    expect(
      getPathAfterWardRoomChange(buildBedsPath({ bedId: 9 }).split('?')[0]),
    ).toBe(INPATIENT_ROUTES.beds);
  });

  it('FR-WARD-007: every other path is unchanged', () => {
    const patientRoute = buildBedsPath({ patientUuid: 'P1' });
    expect(getPathAfterWardRoomChange(patientRoute)).toBe(patientRoute);
  });
});

describe('findSelectedRoom', () => {
  const rooms = [{ name: 'Room-1' }, { name: 'room-2' }] as unknown as Room[];

  it('FR-WARD-012: matches the exact name only', () => {
    expect(findSelectedRoom(rooms, 'Room-1')).toBe(rooms[0]);
    expect(findSelectedRoom(rooms, 'Room-2')).toBeNull();
    expect(findSelectedRoom(rooms, null)).toBeNull();
  });
});

describe('getWardTotals', () => {
  it('FR-WARD-013: available is the total minus the occupied beds of the detail', () => {
    expect(getWardTotals({ totalBeds: 7, occupiedBeds: 3 })).toEqual({
      total: 7,
      available: 4,
      occupied: 3,
    });
  });
});
