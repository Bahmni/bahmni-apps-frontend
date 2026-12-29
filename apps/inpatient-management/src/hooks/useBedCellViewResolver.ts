import { sanitizeCssColor } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import type { BedCellView, BedLayoutItem } from '@bahmni/widgets';
import type { TFunction } from 'i18next';
import { useCallback } from 'react';
import { DEFAULT_BED_TAG_COLOR } from '../constants/data';
import { getOccupantIdentifier } from '../domain/occupant';
import {
  getTagTextTone,
  resolveBedTagColor,
  sortTagMapsByName,
} from '../domain/tagColor';
import type { ColorForTag } from '../providers/inpatientConfig/models';

interface NameParts {
  bedNumber: string;
  identifier: string | null;
  isOccupied: boolean;
  tagNames: string[];
  isCurrent: boolean;
  isConflict: boolean;
}

/** Status, tags, current-bed and conflict suffixes joined into the accessible name (FR-BED-040, G5). */
const buildAccessibleName = (t: TFunction, parts: NameParts): string => {
  const { bedNumber, identifier, tagNames } = parts;
  let baseName = t('INPATIENT_BED_ARIA_AVAILABLE', { bed: bedNumber });
  if (parts.isOccupied) {
    baseName = identifier
      ? t('INPATIENT_BED_ARIA_OCCUPIED', { bed: bedNumber, identifier })
      : t('INPATIENT_BED_ARIA_OCCUPIED_NO_ID', { bed: bedNumber });
  }
  return [
    baseName,
    tagNames.length > 0
      ? t('INPATIENT_BED_ARIA_TAGS_SUFFIX', { tags: tagNames.join(', ') })
      : null,
    parts.isCurrent ? t('INPATIENT_BED_ARIA_CURRENT_SUFFIX') : null,
    parts.isConflict ? t('INPATIENT_BED_ARIA_CONFLICT_SUFFIX') : null,
  ]
    .filter((part): part is string => part !== null)
    .join('. ');
};

/** What the bed cell shows, derived from the bed: texts, accessible name and tag colour with its text tone. */
const buildBedCellView = (
  t: TFunction,
  getEnglish: (key: string) => string,
  bed: BedLayoutItem,
  isCurrent: boolean,
  colorForTags: ColorForTag[],
): BedCellView => {
  const isOccupied = bed.status === 'OCCUPIED';
  const identifier = isOccupied
    ? getOccupantIdentifier(bed.patient ?? undefined)
    : null;
  const bedNumber = bed.bedNumber ?? '';
  const isConflict = bed.occupantCount > 1;
  const tagNames = sortTagMapsByName(bed.bedTagMaps).map(
    (tagMap) => tagMap.bedTag.name,
  );
  // The configured colour (or the legacy grey): it never reaches CSS unless it passed the sanitiser (R-38).
  const configuredColor = resolveBedTagColor(
    bed.bedTagMaps,
    colorForTags,
    getEnglish,
  );
  const tagColor =
    configuredColor === undefined
      ? null
      : (sanitizeCssColor(configuredColor) ?? DEFAULT_BED_TAG_COLOR);

  const accessibleName = buildAccessibleName(t, {
    bedNumber,
    identifier,
    isOccupied,
    tagNames,
    isCurrent,
    isConflict,
  });

  return {
    isOccupied,
    isConflict,
    bedNumber,
    statusText: isOccupied
      ? (identifier ?? t('KEY_OCCUPIED'))
      : t('KEY_AVAILABLE'),
    accessibleName,
    tagColor,
    hasTagFill: tagColor !== null && !isOccupied,
    tone: getTagTextTone(tagColor ?? DEFAULT_BED_TAG_COLOR),
  };
};

/**
 * The function the `BedGrid` widget calls for each bed to get what its cell shows (FR-BED-002, FR-BED-040); it
 * changes with the language and the tag colour configuration.
 */
export const useBedCellViewResolver = (colorForTags: ColorForTag[]) => {
  const { t, i18n } = useTranslation();
  return useCallback(
    (bed: BedLayoutItem, isCurrent: boolean): BedCellView =>
      buildBedCellView(
        t,
        (key) => String(i18n.getFixedT('en')(key)),
        bed,
        isCurrent,
        colorForTags,
      ),
    [t, i18n, colorForTags],
  );
};
