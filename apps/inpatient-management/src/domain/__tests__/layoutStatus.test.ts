import { findBedLayoutStatus } from '../layoutStatus';
import { emptyCell, layoutItem } from './factories';

const layout = {
  uuid: 'w1',
  name: 'General Ward',
  totalBeds: 2,
  occupiedBeds: 1,
  bedLayouts: [
    emptyCell(1, 3),
    layoutItem({ bedId: 7, status: 'AVAILABLE' }),
    layoutItem({ bedId: 8, status: 'OCCUPIED', roomName: 'Room-2' }),
  ],
};

describe('findBedLayoutStatus', () => {
  it('BM-ADMIT-46: reads the status of the bed with that id in any room of the fresh ward layout, null when it is not there', () => {
    expect(findBedLayoutStatus(layout, 8)).toBe('OCCUPIED');
    expect(findBedLayoutStatus(layout, 7)).toBe('AVAILABLE');
    expect(findBedLayoutStatus(layout, 99)).toBeNull();
  });
});
