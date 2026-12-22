import { useCallback, useMemo } from 'react';
import {
  toSelectedTargetBed,
  type SelectedTargetBed,
} from '../domain/bedSelection';
import { useBedLayoutContext } from './useBedLayoutContext';
import { useBedSelection } from './useBedSelection';

interface SelectedTargetBedApi {
  /** `null` when nothing is selected or the selected bed is not in the displayed room. */
  selectedBed: SelectedTargetBed | null;
  /** Applies the same rules as a click on the bed. */
  selectBed: (bedId: number) => void;
  /** Removes `bed` from the URL (006/007 call it after success or a bed-taken conflict). */
  clearSelectedBed: () => void;
}

/** The selected target bed consumed by the ADT specs 006 and 007 (FR-BED-034). */
export const useSelectedTargetBed = (): SelectedTargetBedApi => {
  const { displayed } = useBedLayoutContext();
  const { selectedBedId, select, clear } = useBedSelection();
  const selectedBed = useMemo(
    () =>
      displayed
        ? toSelectedTargetBed(
            displayed.room,
            displayed.wardUuid,
            displayed.wardName,
            selectedBedId,
          )
        : null,
    [displayed, selectedBedId],
  );

  const selectBed = useCallback(
    (bedId: number) => {
      select(bedId);
    },
    [select],
  );

  return { selectedBed, selectBed, clearSelectedBed: clear };
};
