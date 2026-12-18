import { matchPath } from 'react-router';
import { INPATIENT_SEARCH_PARAMS } from '../constants/app';
import { INPATIENT_ROUTES } from '../constants/routes';
import type { BedDetails } from '../services/bed/models';
import type { AdmissionLocationDetail, Room } from '../services/ward/models';

export interface WardRoomParams {
  ward: string | null;
  room: string | null;
}

export interface BedWardContext {
  wardUuid: string | null;
  roomName: string | null;
}

export interface WardRoomSelection {
  wardUuid: string | null;
  roomName: string | null;
  source: 'params' | 'bedContext' | 'none';
}

export interface WardTotalsValue {
  total: number;
  available: number;
  occupied: number;
}

const nonEmpty = (value: string | null): string | null =>
  value === '' ? null : value;

/** Reads `ward` and `room` from the search: empty is absent, `room` without `ward` is ignored (FR-WARD-008). */
export const readWardRoomParams = (search: URLSearchParams): WardRoomParams => {
  const ward = nonEmpty(search.get(INPATIENT_SEARCH_PARAMS.ward));
  const room = nonEmpty(search.get(INPATIENT_SEARCH_PARAMS.room));
  return { ward, room: ward === null ? null : room };
};

/**
 * Ward and room of a bed for pre-selection (FR-WARD-027): the ward of the bed when listed, else the ward the
 * bed is mapped on directly (its physical location), else the bed ward so the not-found state shows.
 * `null` without a bed or while the ward list is not loaded.
 */
export const deriveBedWardContext = (
  bed:
    | Pick<BedDetails, 'wardUuid' | 'roomName' | 'physicalLocationUuid'>
    | null
    | undefined,
  wardUuids: ReadonlySet<string>,
): BedWardContext | null => {
  if (!bed || wardUuids.size === 0) return null;
  const { wardUuid, physicalLocationUuid } = bed;
  let ward = wardUuid;
  if (!(wardUuid && wardUuids.has(wardUuid))) {
    ward =
      physicalLocationUuid && wardUuids.has(physicalLocationUuid)
        ? physicalLocationUuid
        : wardUuid;
  }
  return { wardUuid: ward, roomName: bed.roomName };
};

/** Effective ward and room: URL params win over the bed context; the context room needs the same ward (FR-WARD-009). */
export const resolveWardRoomSelection = (
  params: WardRoomParams,
  context: BedWardContext | null | undefined,
): WardRoomSelection => {
  if (params.ward !== null) {
    const contextRoom =
      context?.wardUuid === params.ward ? context.roomName : null;
    return {
      wardUuid: params.ward,
      roomName: params.room ?? contextRoom,
      source: 'params',
    };
  }
  if (context?.wardUuid) {
    return {
      wardUuid: context.wardUuid,
      roomName: context.roomName,
      source: 'bedContext',
    };
  }
  return { wardUuid: null, roomName: null, source: 'none' };
};

const setOrDelete = (
  params: URLSearchParams,
  name: string,
  value: string | null,
) => {
  if (value === null) {
    params.delete(name);
  } else {
    params.set(name, value);
  }
};

/**
 * Search of a ward or room click: a ward change drops `room`, every call drops `bed` (owned by spec 004),
 * unrelated params stay; encoding is left to URLSearchParams (FR-WARD-004/005/015/023).
 */
export const buildBedsSearch = (
  current: URLSearchParams,
  next: { ward?: string | null; room?: string | null },
): string => {
  const params = new URLSearchParams(current);
  if (next.ward !== undefined) {
    params.delete(INPATIENT_SEARCH_PARAMS.room);
    setOrDelete(params, INPATIENT_SEARCH_PARAMS.ward, next.ward);
  }
  if (next.room !== undefined) {
    setOrDelete(params, INPATIENT_SEARCH_PARAMS.room, next.room);
  }
  params.delete(INPATIENT_SEARCH_PARAMS.bed);
  const query = params.toString();
  return query ? `?${query}` : '';
};

/** Route path after a ward or room click: the bed route is left for the beds route, any other path stays (FR-WARD-007). */
export const getPathAfterWardRoomChange = (routePath: string): string =>
  matchPath(INPATIENT_ROUTES.bedById, routePath)
    ? INPATIENT_ROUTES.beds
    : routePath;

/** The room with exactly this name, or `null` (FR-WARD-012). */
export const findSelectedRoom = (
  rooms: Room[],
  roomName: string | null,
): Room | null =>
  roomName === null
    ? null
    : (rooms.find((room) => room.name === roomName) ?? null);

/** Totals of a ward detail: available = total - occupied (FR-WARD-013). */
export const getWardTotals = (
  detail: Pick<AdmissionLocationDetail, 'totalBeds' | 'occupiedBeds'>,
): WardTotalsValue => ({
  total: detail.totalBeds,
  available: detail.totalBeds - detail.occupiedBeds,
  occupied: detail.occupiedBeds,
});
