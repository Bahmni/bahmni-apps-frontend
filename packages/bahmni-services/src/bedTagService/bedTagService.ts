import { del, post } from '../api';
import { getAllPages } from '../utils/paging';
import { BED_TAG_MAP_URL, BED_TAG_URL, bedTagMapUrl } from './constants';
import type {
  AssignBedTagRequest,
  BedTagMapCreatedResponse,
  BedTagResponse,
} from './models';

/** GET bedTag (paged, all pages): the bed tag master data. */
export const getBedTags = (): Promise<BedTagResponse[]> =>
  getAllPages<BedTagResponse>(BED_TAG_URL);

/**
 * POST bedTagMap/: tags a bed. Resolves only the uuid of the new map: the response's `bedTag` is unusable
 * (LIVE: its name is null and its uuid is random).
 */
export const assignBedTag = async ({
  bedId,
  bedTagId,
}: AssignBedTagRequest): Promise<BedTagMapCreatedResponse> => {
  const created = await post<BedTagMapCreatedResponse>(BED_TAG_MAP_URL, {
    bedTag: { id: bedTagId },
    bed: { id: bedId },
  });
  return { uuid: created.uuid };
};

/** DELETE bedTagMap/{uuid}: removes a tag from a bed. */
export const unassignBedTag = async (bedTagMapUuid: string): Promise<void> => {
  await del(bedTagMapUrl(bedTagMapUuid));
};
