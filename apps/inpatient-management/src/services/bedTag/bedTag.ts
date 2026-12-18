import { del, post } from '@bahmni/services';
import { getAllPages } from '../paging';
import { BED_TAG_MAP_URL, BED_TAG_URL, bedTagMapUrl } from './constants';
import type { BedTag, RawBedTagMapCreated } from './models';

/** GET bedTag (paged, all pages): the bed tag master data. */
export const getBedTags = (): Promise<BedTag[]> =>
  getAllPages<BedTag>(BED_TAG_URL);

/**
 * POST bedTagMap/: tags a bed. Resolves only the uuid of the new map: the response's `bedTag` is unusable
 * (LIVE: its name is null and its uuid is random), so display data always comes from the refetched layout.
 */
export const assignBedTag = async ({
  bedId,
  bedTagId,
}: {
  bedId: number;
  bedTagId: number;
}): Promise<{ uuid: string }> => {
  const created = await post<RawBedTagMapCreated>(BED_TAG_MAP_URL, {
    bedTag: { id: bedTagId },
    bed: { id: bedId },
  });
  return { uuid: created.uuid };
};

/** DELETE bedTagMap/{uuid}: removes a tag from a bed. */
export const unassignBedTag = async (bedTagMapUuid: string): Promise<void> => {
  await del(bedTagMapUrl(bedTagMapUuid));
};
