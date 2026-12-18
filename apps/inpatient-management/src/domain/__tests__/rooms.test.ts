import { countRoomBeds, groupBedsIntoRooms, sortByName } from '../rooms';
import { emptyCell, layoutItem } from './factories';

describe('groupBedsIntoRooms and countRoomBeds', () => {
  it('BM-WARD-37, BM-DATA-09: each room counts its beds, its available beds and occupied = total - available', () => {
    const rooms = groupBedsIntoRooms([
      layoutItem({ bedId: 1, roomName: 'Room-1', status: 'AVAILABLE' }),
      layoutItem({ bedId: 2, roomName: 'Room-1', status: 'OCCUPIED' }),
      layoutItem({ bedId: 3, roomName: 'Room-2', status: 'OCCUPIED' }),
    ]);

    expect(
      rooms.map(({ name, totalBeds, availableBeds, occupiedBeds }) => ({
        name,
        totalBeds,
        availableBeds,
        occupiedBeds,
      })),
    ).toEqual([
      { name: 'Room-1', totalBeds: 2, availableBeds: 1, occupiedBeds: 1 },
      { name: 'Room-2', totalBeds: 1, availableBeds: 0, occupiedBeds: 1 },
    ]);
  });

  it('DEF-WARD-13 / DEF-DATA-01 / BM-DATA-10: empty layout cells never count as beds, and a room of only empty cells is listed with 0 beds', () => {
    const items = [
      layoutItem({ bedId: 1, status: 'AVAILABLE' }),
      layoutItem({ bedId: 2, status: 'OCCUPIED' }),
      layoutItem({ bedId: 3, status: 'OCCUPIED' }),
      emptyCell(2, 1),
      emptyCell(2, 2),
    ];

    expect(countRoomBeds(items)).toEqual({
      totalBeds: 3,
      availableBeds: 1,
      occupiedBeds: 2,
    });
    const rooms = groupBedsIntoRooms([emptyCell(1, 1, 'Annex')]);
    expect(rooms).toHaveLength(1);
    expect(rooms[0]).toMatchObject({ name: 'Annex', totalBeds: 0 });
    expect(rooms[0].beds).toHaveLength(1);
  });

  it('BM-WARD-45, BM-DATA-11: rooms are sorted by name, numeric and case-insensitive, whatever the insertion order', () => {
    const rooms = groupBedsIntoRooms(
      ['10', '2', 'Room-B', 'Room-A'].map((roomName, index) =>
        layoutItem({ bedId: index + 1, roomName }),
      ),
    );

    expect(rooms.map((room) => room.name)).toEqual([
      '2',
      '10',
      'Room-A',
      'Room-B',
    ]);
    expect(
      sortByName([{ name: 'room-b' }, { name: 'Room-A' }]).map((i) => i.name),
    ).toEqual(['Room-A', 'room-b']);
  });
});
