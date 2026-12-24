import { TagPicker } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { BED_TAG_TEST_IDS } from '../../constants/bedTags';
import { sortTagsByName } from '../../domain/bedTags';
import type { BedTag } from '../../types/bedTag';

interface BedTagsPickerProps {
  /** The tag master data. */
  tags: BedTag[];
  /** The draft selection. */
  draft: BedTag[];
  disabled: boolean;
  onAdd: (tag: BedTag) => void;
  onRemove: (tag: BedTag) => void;
}

const toItem = (tag: BedTag) => ({ id: tag.uuid, label: tag.name });

/** The quick buttons, chips and type-ahead of the dialog: names the tags for the generic picker and translates it. */
export const BedTagsPicker = ({
  tags,
  draft,
  disabled,
  onAdd,
  onRemove,
}: BedTagsPickerProps) => {
  const { t } = useTranslation();

  return (
    <TagPicker
      testId={BED_TAG_TEST_IDS.picker}
      autoFocus
      hideInput
      quickItems={sortTagsByName(tags).map(toItem)}
      selected={sortTagsByName(draft).map(toItem)}
      suggestions={[]}
      minQueryLength={0}
      disabled={disabled}
      labels={{
        availableGroup: t('INPATIENT_TAG_AVAILABLE_TAGS_LABEL'),
        selectedGroup: t('INPATIENT_TAG_SELECTED_TAGS_LABEL'),
        removeLabel: (name) => t('INPATIENT_TAG_REMOVE_TAG_LABEL', { name }),
      }}
      onQueryChange={() => undefined}
      // `forEach(onAdd)` would also pass the index and the array to the handler: call it with the tag only.
      onAdd={(id) =>
        tags.filter((item) => item.uuid === id).forEach((tag) => onAdd(tag))
      }
      onRemove={(id) =>
        draft.filter((item) => item.uuid === id).forEach((tag) => onRemove(tag))
      }
    />
  );
};
