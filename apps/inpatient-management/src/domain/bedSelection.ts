import { INPATIENT_SEARCH_PARAMS } from '../constants/app';
import { buildBedsPath } from '../constants/routes';
import type { PatientRef } from '../services/bed/models';
import type { BedStatus, Room } from '../services/ward/models';
import type { WardManagementMode } from './adtAvailability';

export interface BedSelectionInput {
  mode: WardManagementMode;
  bed: { bedId: number; status: BedStatus | null; patient: PatientRef | null };
  /** The patient's own bed (patient route) or the bed of the bed route. */
  currentBedId: number | null;
  /** The route patient (patient mode); empty in the other modes, where it is not used. */
  currentPatientUuid: string;
  /** `?ward=..&room=..[&bed=..]` of the current URL. */
  currentSearch: string;
  /** The bed in the path on the bed route (a click on it is a no-op). */
  currentPathBedId: number | null;
}

export interface BedSelectionOutcome {
  selectedBedId: number;
  /** Router path + search built with `buildBedsPath`, or `null` when nothing has to change. */
  navigateTo: string | null;
  /** History mode for `navigateTo`. */
  replace: boolean;
}

export interface SelectedTargetBed {
  bedId: number;
  bedNumber: string;
  status: BedStatus;
  wardUuid: string;
  wardName: string;
  roomName: string;
}

/** `bedId` param -> `bed`; else `patientUuid` -> `patient`; else `none` (FR-BED-006). */
export const getWardManagementMode = (params: {
  bedId?: string;
  patientUuid?: string;
}): WardManagementMode => {
  if (params.bedId !== undefined) return 'bed';
  return params.patientUuid !== undefined ? 'patient' : 'none';
};

const searchWithoutBed = (search: string): URLSearchParams => {
  const params = new URLSearchParams(search);
  params.delete(INPATIENT_SEARCH_PARAMS.bed);
  return params;
};

const patientOutcome = (i: BedSelectionInput): BedSelectionOutcome => {
  const { bed, currentPatientUuid } = i;
  const occupantUuid =
    bed.status === 'OCCUPIED' ? (bed.patient?.uuid ?? null) : null;
  if (occupantUuid !== null && occupantUuid !== currentPatientUuid) {
    return {
      selectedBedId: bed.bedId,
      navigateTo: buildBedsPath({
        patientUuid: occupantUuid,
        search: searchWithoutBed(i.currentSearch),
      }),
      replace: false,
    };
  }
  const isOwnBed = bed.bedId === i.currentBedId || occupantUuid !== null;
  const search = searchWithoutBed(i.currentSearch);
  if (!isOwnBed) search.set(INPATIENT_SEARCH_PARAMS.bed, String(bed.bedId));
  const unchanged =
    search.toString() === new URLSearchParams(i.currentSearch).toString();
  return {
    selectedBedId: bed.bedId,
    navigateTo: unchanged
      ? null
      : buildBedsPath({ patientUuid: currentPatientUuid, search }),
    replace: true,
  };
};

/**
 * What a bed click does (FR-BED-007/008/009): bed route for `none`/`bed` (push, no-op on the bed already in the path);
 * in patient context the target bed travels as `?bed=` (replace), the own bed drops it, and an occupied bed of
 * another patient pushes that patient route.
 */
export const getBedSelectionOutcome = (
  i: BedSelectionInput,
): BedSelectionOutcome => {
  if (i.mode === 'patient') return patientOutcome(i);
  const isPathBed = i.mode === 'bed' && i.bed.bedId === i.currentPathBedId;
  return {
    selectedBedId: i.bed.bedId,
    navigateTo: isPathBed
      ? null
      : buildBedsPath({
          bedId: i.bed.bedId,
          search: searchWithoutBed(i.currentSearch),
        }),
    replace: false,
  };
};

/**
 * The selected bed id (FR-BED-006): the path bed on the bed route; on the patient route the valid `bed` param, else
 * the own bed, each only when it is in the displayed room; nothing on `/beds`.
 */
export const resolveSelectedBedId = (a: {
  mode: WardManagementMode;
  pathBedId: number | null;
  bedParam: number | null;
  currentBedId: number | null;
  roomBedIds: ReadonlySet<number>;
}): number | null => {
  const inRoom = (id: number | null): id is number =>
    id !== null && a.roomBedIds.has(id);
  if (a.mode === 'bed') return inRoom(a.pathBedId) ? a.pathBedId : null;
  if (a.mode !== 'patient') return null;
  if (inRoom(a.bedParam)) return a.bedParam;
  return inRoom(a.currentBedId) ? a.currentBedId : null;
};

/** The selected target bed of specs 006/007 from the displayed room; `null` when the bed is not in it (FR-BED-034). */
export const toSelectedTargetBed = (
  room: Room,
  wardUuid: string,
  wardName: string,
  bedId: number | null,
): SelectedTargetBed | null => {
  const bed = room.beds.find((item) => bedId !== null && item.bedId === bedId);
  const id = bed?.bedId ?? null;
  const status = bed?.status ?? null;
  if (id === null || status === null) return null;
  return {
    bedId: id,
    bedNumber: bed?.bedNumber ?? '',
    status,
    wardUuid,
    wardName,
    roomName: room.name,
  };
};

/** Edit-tags link condition, a copy of spec 008's `canEditBedTags` (FR-BED-012): privilege, a bed, bed route. */
export const canShowEditTagsAction = (a: {
  hasEditBedTagsPrivilege: boolean;
  selectedBed: SelectedTargetBed | null;
  mode: WardManagementMode;
}): boolean =>
  a.hasEditBedTagsPrivilege && a.selectedBed !== null && a.mode === 'bed';
