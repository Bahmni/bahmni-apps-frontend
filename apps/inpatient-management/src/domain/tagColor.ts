import { getReadableTextTone } from '@bahmni/design-system';
import { TEXT_TONE_LUMINANCE_THRESHOLD } from '../constants/bed';
import { DEFAULT_BED_TAG_COLOR } from '../constants/data';
import type { ColorForTag } from '../providers/inpatientConfig/models';
import type { BedTag, BedTagMap } from '../types/bedTag';

const MULTI_TAG_KEY = 'MULTITAG_KEY';
const MULTI_TAG_LABEL = 'MultiTag';
const MULTI_TAG_MIN_TAGS = 2;

/**
 * Colour of a bed by its tags (legacy rule, FR-DATA-008): none for an untagged bed; the MultiTag entry for
 * two or more tags; the entry whose English name equals the tag name for one tag (the last match wins, as
 * the legacy loop overwrote); the default colour otherwise. `translateEn` resolves a key in the ENGLISH
 * bundle whatever the UI language (DEF-DATA-23). Pure: nothing is written to the tags.
 */
export const resolveBedTagColor = (
  bedTagMaps: BedTagMap[],
  colorForTags: ColorForTag[],
  translateEn: (key: string) => string,
): string | undefined => {
  if (bedTagMaps.length === 0) return undefined;
  let color: string | undefined;
  colorForTags.forEach((entry) => {
    const isMatch =
      bedTagMaps.length >= MULTI_TAG_MIN_TAGS
        ? entry.name === MULTI_TAG_KEY ||
          translateEn(entry.name) === MULTI_TAG_LABEL
        : translateEn(entry.name) === bedTagMaps[0].bedTag.name;
    if (isMatch) color = entry.color;
  });
  return color ?? DEFAULT_BED_TAG_COLOR;
};

const tagNameCollator = new Intl.Collator('en', { sensitivity: 'base' });

/** Orders two tags by name (case-insensitive), then id: the one display order of every tag list (FR-TAG-005). */
export const compareTagsByName = (a: BedTag, b: BedTag): number =>
  tagNameCollator.compare(a.name, b.name) || a.id - b.id;

/** Tag maps sorted by tag name, then id, for display: the server returns an unordered Set (FR-DATA-009). */
export const sortTagMapsByName = (bedTagMaps: BedTagMap[]): BedTagMap[] =>
  [...bedTagMaps].sort((a, b) => compareTagsByName(a.bedTag, b.bedTag));

/**
 * Text tone for a tag background (FR-BED-003, DEF-BED-08): dark text above the luminance threshold, light below;
 * an unreadable colour gives dark text (the legacy white text was unreadable on light colours).
 */
export const getTagTextTone = (background: string): 'dark' | 'light' =>
  getReadableTextTone(background, TEXT_TONE_LUMINANCE_THRESHOLD);
