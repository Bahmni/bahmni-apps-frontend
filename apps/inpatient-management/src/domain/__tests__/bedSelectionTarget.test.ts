import type { Room } from '../../services/ward/models';
import { canShowEditTagsAction, toSelectedTargetBed } from '../bedSelection';
import { layoutItem } from './factories';

describe('toSelectedTargetBed', () => {
  const room: Room = {
    name: 'R',
    totalBeds: 2,
    availableBeds: 1,
    occupiedBeds: 1,
    beds: [
      layoutItem({ bedId: 7, bedNumber: 'G7', status: 'AVAILABLE' }),
      layoutItem({
        bedId: 8,
        bedNumber: 'G8',
        status: 'OCCUPIED',
        columnNumber: 2,
      }),
    ],
  };

  it('BM-BED-57: builds exactly the contract object from the displayed room', () => {
    expect(toSelectedTargetBed(room, 'W', 'General Ward', 7)).toEqual({
      bedId: 7,
      bedNumber: 'G7',
      status: 'AVAILABLE',
      wardUuid: 'W',
      wardName: 'General Ward',
      roomName: 'R',
    });
  });

  it('BM-BED-57: is null for no selection or a bed that is not in the room', () => {
    expect(toSelectedTargetBed(room, 'W', 'General Ward', null)).toBeNull();
    expect(toSelectedTargetBed(room, 'W', 'General Ward', 99)).toBeNull();
  });

  it('BM-BED-57: a bed whose number is missing in the response keeps an empty number instead of failing', () => {
    const noNumber: Room = {
      ...room,
      beds: [layoutItem({ bedId: 3, bedNumber: null, status: 'AVAILABLE' })],
    };
    expect(
      toSelectedTargetBed(noNumber, 'W', 'General Ward', 3)?.bedNumber,
    ).toBe('');
  });
});

describe('canShowEditTagsAction', () => {
  const selectedBed = {
    bedId: 7,
    bedNumber: 'G7',
    status: 'AVAILABLE' as const,
    wardUuid: 'W',
    wardName: 'General Ward',
    roomName: 'R',
  };
  const modes = ['none', 'bed', 'patient'] as const;

  it.each(
    [true, false].flatMap((hasPrivilege) =>
      [true, false].flatMap((hasBed) =>
        modes.map((mode) => [hasPrivilege, hasBed, mode] as const),
      ),
    ),
  )(
    'DEF-BED-21, BM-BED-41: privilege %s, bed selected %s, mode %s',
    (hasPrivilege, hasBed, mode) => {
      expect(
        canShowEditTagsAction({
          hasEditBedTagsPrivilege: hasPrivilege,
          selectedBed: hasBed ? selectedBed : null,
          mode,
        }),
      ).toBe(hasPrivilege && hasBed && mode === 'bed');
    },
  );
});
