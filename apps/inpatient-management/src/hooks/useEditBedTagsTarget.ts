import { useUserPrivilege } from '@bahmni/widgets';
import type { SelectedTargetBed } from '../domain/bedSelection';
import { canEditBedTags, hasBedTagPrivileges } from '../domain/bedTags';
import type { BedLayoutItem } from '../types/ward';
import { useBedLayoutContext } from './useBedLayoutContext';
import { useSelectedTargetBed } from './useSelectedTargetBed';

/** What the Edit control and the dialog need about the bed whose tags are edited. */
export interface EditBedTagsTarget {
  bed: BedLayoutItem & { bedId: number };
  wardUuid: string;
  wardName: string;
  roomName: string;
  /** The user also holds `Get Bed Tags` and `Get Beds`, so the editor can work (FR-TAG-021). */
  canUseEditor: boolean;
}

/**
 * The bed to edit, or `null` when the Edit control must not render (FR-TAG-001/002): no `Edit Bed Tags` (or privileges
 * still unknown), not the bed route, or the route bed is not in the displayed room. Reads the same contexts as spec
 * 004's panel, so the node needs no props.
 */
export const useEditBedTagsTarget = (): EditBedTagsTarget | null => {
  const { mode, displayed } = useBedLayoutContext();
  const { selectedBed } = useSelectedTargetBed();
  const { userPrivileges } = useUserPrivilege();
  if (!canEditBedTags(userPrivileges, mode === 'bed', selectedBed !== null)) {
    return null;
  }
  // The predicate also checked that a bed is selected, which is derived from the displayed room (`useSelectedTargetBed`):
  // a room is displayed and the bed's layout item is found in it, and a bed with an id is never an empty cell (null id).
  const selected = selectedBed as SelectedTargetBed;
  const { room } = displayed as NonNullable<typeof displayed>;
  const bed = room.beds.find(
    (item) => item.bedId === selected.bedId,
  ) as BedLayoutItem & { bedId: number };
  return {
    bed,
    wardUuid: selected.wardUuid,
    wardName: selected.wardName,
    roomName: selected.roomName,
    canUseEditor: hasBedTagPrivileges(userPrivileges),
  };
};
