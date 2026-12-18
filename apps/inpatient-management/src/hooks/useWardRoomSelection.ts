import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { toAppPath, toRoutePath } from '../domain/navigation';
import {
  buildBedsSearch,
  deriveBedWardContext,
  getPathAfterWardRoomChange,
  readWardRoomParams,
  resolveWardRoomSelection,
} from '../domain/wardRoomSelection';
import type { BedDetails } from '../services/bed/models';
import { useWards } from './useWards';

interface WardRoomSelectionApi {
  /** Effective ward uuid (URL param, else the bed/patient context). */
  wardUuid: string | null;
  /** Effective room name (URL param, else the bed/patient context of the same ward). */
  roomName: string | null;
  /** Pushes `?ward=<uuid>`: room and bed are dropped, the bed route is left. */
  selectWard: (uuid: string) => void;
  /** Pushes `ward` + `room`: the bed is dropped; no-op for the room that is already selected. */
  selectRoom: (name: string) => void;
}

/**
 * Ward and room selection of the Ward View. The effective values are derived from the URL and the context bed on
 * every render and never stored (FR-WARD-010, FR-WARD-022); only the clicks write the URL, as push entries.
 */
export const useWardRoomSelection = (
  contextBed: BedDetails | null | undefined,
): WardRoomSelectionApi => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { data: wards } = useWards();

  const wardUuids = useMemo(
    () => new Set((wards ?? []).map((ward) => ward.uuid)),
    [wards],
  );
  const selection = useMemo(
    () =>
      resolveWardRoomSelection(
        readWardRoomParams(new URLSearchParams(search)),
        deriveBedWardContext(contextBed, wardUuids),
      ),
    [search, contextBed, wardUuids],
  );

  const go = useCallback(
    (next: { ward: string | null; room?: string }) => {
      const routePath = getPathAfterWardRoomChange(toRoutePath(pathname));
      const target = `${toAppPath(routePath)}${buildBedsSearch(
        new URLSearchParams(search),
        next,
      )}`;
      if (target !== `${pathname}${search}`) {
        void navigate(target);
      }
    },
    [navigate, pathname, search],
  );

  const selectWard = useCallback((uuid: string) => go({ ward: uuid }), [go]);
  const { wardUuid, roomName } = selection;
  const selectRoom = useCallback(
    (name: string) => {
      if (name === roomName) return;
      go({ ward: wardUuid, room: name });
    },
    [go, roomName, wardUuid],
  );

  return { wardUuid, roomName, selectWard, selectRoom };
};
