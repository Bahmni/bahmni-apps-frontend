import { hasPrivilege, type UserPrivilege } from '@bahmni/services';
import {
  EDIT_BED_TAGS_PRIVILEGE,
  GET_BED_TAGS_PRIVILEGE,
  GET_BEDS_PRIVILEGE,
} from '../constants/app';
import type { BedTag, BedTagMap, TagDelta } from '../types/bedTag';
import { compareTagsByName } from './tagColor';

/** Tags sorted by name (case-insensitive), then id; the server order is not stable (FR-TAG-005, DEF-TAG-13). */
export const sortTagsByName = (tags: BedTag[]): BedTag[] =>
  [...tags].sort(compareTagsByName);

/** The first occurrence of every tag uuid, in order. */
const uniqueByUuid = (tags: BedTag[]): BedTag[] => {
  const seen = new Set<string>();
  return tags.filter((tag) => {
    if (seen.has(tag.uuid)) return false;
    seen.add(tag.uuid);
    return true;
  });
};

/**
 * What an Update sends (FR-TAG-009): `toAdd` = draft tags without a map, in draft order; `toRemove` = EVERY map whose
 * tag is not in the draft. Both are keyed by `bedTag.uuid`, so the selection history never matters.
 */
export const computeTagDelta = (
  currentMaps: BedTagMap[],
  draft: BedTag[],
): TagDelta => {
  const current = new Set(currentMaps.map((map) => map.bedTag.uuid));
  const wanted = new Set(draft.map((tag) => tag.uuid));
  return {
    toAdd: uniqueByUuid(draft).filter((tag) => !current.has(tag.uuid)),
    toRemove: currentMaps.filter((map) => !wanted.has(map.bedTag.uuid)),
  };
};

/**
 * Whether the Edit control is shown (FR-TAG-001/002): `Edit Bed Tags`, a bed selected in the displayed room and the
 * bed route. The same truth table as spec 004's `canShowEditTagsAction` (copied, not imported, spec 008).
 */
export const canEditBedTags = (
  privileges: UserPrivilege[] | null,
  routeIsBedRoute: boolean,
  hasBed: boolean,
): boolean =>
  hasPrivilege(privileges, EDIT_BED_TAGS_PRIVILEGE) &&
  hasBed &&
  routeIsBedRoute;

/** Whether the Edit control is enabled: the server needs `Edit Bed Tags` AND `Get Bed Tags` AND `Get Beds` (FR-TAG-021). */
export const hasBedTagPrivileges = (
  privileges: UserPrivilege[] | null,
): boolean =>
  hasPrivilege(privileges, EDIT_BED_TAGS_PRIVILEGE) &&
  hasPrivilege(privileges, GET_BED_TAGS_PRIVILEGE) &&
  hasPrivilege(privileges, GET_BEDS_PRIVILEGE);
