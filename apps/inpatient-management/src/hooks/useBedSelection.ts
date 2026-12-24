import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { INPATIENT_SEARCH_PARAMS } from '../constants/app';
import type { WardManagementMode } from '../domain/adtAvailability';
import { parseBedId } from '../domain/bedId';
import {
  getBedSelectionOutcome,
  resolveSelectedBedId,
  type BedSelectionOutcome,
} from '../domain/bedSelection';
import { toAppPath } from '../domain/navigation';
import { useBedLayoutContext } from './useBedLayoutContext';

interface BedSelectionApi {
  selectedBedId: number | null;
  /** Applies the click rules; returns the outcome, or `null` for an empty cell or a bed that is not in the displayed room. */
  select: (bedId: number | null) => BedSelectionOutcome | null;
  /** Removes `bed` from the URL (replace); no-op on the bed route or when it is absent. */
  clear: () => void;
}

type Displayed = NonNullable<
  ReturnType<typeof useBedLayoutContext>['displayed']
>;

/** The search a click starts from: without a patient the effective ward and room are written so the context survives (FR-BED-007). */
const searchForClick = (
  search: string,
  mode: WardManagementMode,
  displayed: Displayed,
): string => {
  const params = new URLSearchParams(search);
  if (mode !== 'patient') {
    params.set(INPATIENT_SEARCH_PARAMS.ward, displayed.wardUuid);
    params.set(INPATIENT_SEARCH_PARAMS.room, displayed.room.name);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
};

/** Ids of the beds of the displayed room. */
const bedIdsOf = (displayed: Displayed | null): Set<number> =>
  new Set(
    (displayed?.room.beds ?? []).flatMap((item) =>
      item.bedId === null ? [] : [item.bedId],
    ),
  );

/**
 * Core of the bed selection (research D2/D3): the selected bed is derived from the URL, the clicks write it.
 * `useSelectedTargetBed` is the public contract over this hook; the layout uses it for the click outcome.
 */
export const useBedSelection = (): BedSelectionApi => {
  const { mode, displayed, currentBedId, pathBedId, patientUuid } =
    useBedLayoutContext();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  const roomBedIds = useMemo(() => bedIdsOf(displayed), [displayed]);
  const bedParam = parseBedId(
    new URLSearchParams(search).get(INPATIENT_SEARCH_PARAMS.bed) ?? undefined,
  );
  const selectedBedId = resolveSelectedBedId({
    mode,
    pathBedId,
    bedParam,
    currentBedId,
    roomBedIds,
  });

  const select = useCallback(
    (bedId: number | null): BedSelectionOutcome | null => {
      const item = displayed?.room.beds.find((bed) => bed.bedId === bedId);
      const itemBedId = item?.bedId ?? null;
      if (!displayed || item === undefined || itemBedId === null) return null;
      const outcome = getBedSelectionOutcome({
        mode,
        bed: { bedId: itemBedId, status: item.status, patient: item.patient },
        currentBedId,
        currentPatientUuid: patientUuid ?? '',
        currentSearch: searchForClick(search, mode, displayed),
        currentPathBedId: pathBedId,
      });
      if (outcome.navigateTo !== null) {
        void navigate(toAppPath(outcome.navigateTo), {
          replace: outcome.replace,
        });
      }
      return outcome;
    },
    [displayed, search, mode, currentBedId, patientUuid, pathBedId, navigate],
  );

  const clear = useCallback(() => {
    const params = new URLSearchParams(search);
    if (mode !== 'patient' || !params.has(INPATIENT_SEARCH_PARAMS.bed)) return;
    params.delete(INPATIENT_SEARCH_PARAMS.bed);
    const query = params.toString();
    const querySuffix = query === '' ? '' : `?${query}`;
    void navigate(`${pathname}${querySuffix}`, { replace: true });
  }, [mode, navigate, pathname, search]);

  return { selectedBedId, select, clear };
};
