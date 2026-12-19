import { useMemo } from 'react';
import { useParams } from 'react-router';
import type { WardManagementMode } from '../domain/adtAvailability';
import { parseBedId } from '../domain/bedId';
import { getWardManagementMode } from '../domain/bedSelection';
import { findSelectedRoom } from '../domain/wardRoomSelection';
import type { BedDetails } from '../services/bed';
import type { Room } from '../services/ward';
import { useWardContextBed } from './useWardContextBed';
import { useWardDetail } from './useWardDetail';
import { useWardRoomSelection } from './useWardRoomSelection';
import { useWards } from './useWards';

interface BedLayoutContext {
  mode: WardManagementMode;
  /** The displayed room with the ward it belongs to; known together or not at all (ward detail not loaded yet, unknown room). */
  displayed: { wardUuid: string; wardName: string; room: Room } | null;
  /** The patient's own bed (patient route) or the bed of the bed route. */
  currentBedId: number | null;
  /** The bed id in the path of the bed route. */
  pathBedId: number | null;
  patientUuid: string | null;
  /** The bed that gives the route its ward and room context, `null` when there is none or it cannot be read. */
  contextBed: BedDetails | null;
}

/**
 * Everything the bed layout derives from the route (FR-BED-005/006): mode, the effective ward and room of the
 * Ward View (003), the displayed room from the ward detail, the current bed and the route patient. Nothing is stored.
 */
export const useBedLayoutContext = (): BedLayoutContext => {
  const { bedId, patientUuid } = useParams();
  const mode = getWardManagementMode({ bedId, patientUuid });
  const { contextBed } = useWardContextBed();
  const { wardUuid, roomName } = useWardRoomSelection(contextBed);
  const { data: wards } = useWards();
  const isKnownWard =
    wardUuid !== null && wards?.some((ward) => ward.uuid === wardUuid) === true;
  const detailQuery = useWardDetail(isKnownWard ? wardUuid : undefined);
  const detail = detailQuery.data;
  const room = useMemo(
    () => (detail ? findSelectedRoom(detail.rooms, roomName) : null),
    [detail, roomName],
  );

  const displayed =
    detail && room
      ? { wardUuid: detail.uuid, wardName: detail.name, room }
      : null;

  return {
    mode,
    displayed,
    currentBedId: contextBed?.bedId ?? null,
    pathBedId: parseBedId(bedId),
    patientUuid: patientUuid ?? null,
    contextBed,
  };
};
