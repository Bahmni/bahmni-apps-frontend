import { useUserPrivilege } from '@bahmni/widgets';
import { renderHook } from '@testing-library/react';
import { EDIT_BED_TAGS_PRIVILEGE } from '../../constants/app';
import { layoutItem } from '../../domain/__tests__/factories';
import type { SelectedTargetBed } from '../../domain/bedSelection';
import type { Room } from '../../types/ward';
import { useBedLayoutContext } from '../useBedLayoutContext';
import { useEditBedTagsTarget } from '../useEditBedTagsTarget';
import { useSelectedTargetBed } from '../useSelectedTargetBed';

jest.mock('@bahmni/widgets', () => ({ useUserPrivilege: jest.fn() }));
jest.mock('../useBedLayoutContext');
jest.mock('../useSelectedTargetBed');

const bed = layoutItem({ bedId: 7, bedNumber: 'G7' });
const selectedBed: SelectedTargetBed = {
  bedId: 7,
  bedNumber: 'G7',
  status: 'AVAILABLE',
  wardUuid: 'ward-1',
  wardName: 'General Ward',
  roomName: 'Room-1',
};

const arrange = (a: {
  mode?: 'bed' | 'patient';
  selected?: SelectedTargetBed | null;
  privileges?: string[] | null;
}): void => {
  (useBedLayoutContext as jest.Mock).mockReturnValue({
    mode: a.mode ?? 'bed',
    displayed: {
      wardUuid: 'ward-1',
      wardName: 'General Ward',
      room: { name: 'Room-1', beds: [bed] } as unknown as Room,
    },
  });
  (useSelectedTargetBed as jest.Mock).mockReturnValue({
    selectedBed: a.selected === undefined ? selectedBed : a.selected,
  });
  (useUserPrivilege as jest.Mock).mockReturnValue({
    userPrivileges:
      a.privileges === null
        ? null
        : (a.privileges ?? [EDIT_BED_TAGS_PRIVILEGE]).map((name) => ({
            uuid: name,
            name,
          })),
  });
};

describe('useEditBedTagsTarget', () => {
  it('BM-TAG-01: the bed route with Edit Bed Tags and a selected bed gives the bed, its ward and room (the control guards itself as well as the panel)', () => {
    arrange({});

    const { result } = renderHook(() => useEditBedTagsTarget());

    expect(result.current).toMatchObject({
      bed,
      wardUuid: 'ward-1',
      wardName: 'General Ward',
      roomName: 'Room-1',
      canUseEditor: false,
    });
  });

  it.each([
    ['without Edit Bed Tags', { privileges: ['Get Beds'] }],
    ['while the privileges are unknown', { privileges: null }],
    ['off the bed route', { mode: 'patient' as const }],
    ['with no selected bed', { selected: null }],
  ])('BM-TAG-02, 03, 05, 06: no target %s', (_name, input) => {
    arrange(input);

    const { result } = renderHook(() => useEditBedTagsTarget());

    expect(result.current).toBeNull();
  });
});
