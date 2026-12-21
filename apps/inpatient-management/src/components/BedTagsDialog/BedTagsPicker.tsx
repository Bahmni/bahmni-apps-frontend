import { TagPicker } from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useState } from 'react';
import {
  BED_TAG_IDS,
  BED_TAG_TEST_IDS,
  MIN_TAG_QUERY_LENGTH,
} from '../../constants/bedTags';
import { sortTagsByName } from '../../domain/bedTags';
import type { BedTag } from '../../types/bedTag';

interface BedTagsPickerProps {
  /** The tag master data. */
  tags: BedTag[];
  /** The draft selection. */
  draft: BedTag[];
  suggestions: (query: string) => BedTag[];
  disabled: boolean;
  /** Nothing can be added (no tag is configured), but the draft can still be edited. */
  inputDisabled: boolean;
  onAdd: (tag: BedTag) => void;
  onRemove: (tag: BedTag) => void;
}

const toItem = (tag: BedTag) => ({ id: tag.uuid, label: tag.name });

/** The quick buttons, chips and type-ahead of the dialog: names the tags for the generic picker and translates it. */
export const BedTagsPicker = ({
  tags,
  draft,
  suggestions,
  disabled,
  inputDisabled,
  onAdd,
  onRemove,
}: BedTagsPickerProps) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');

  return (
    <TagPicker
      testId={BED_TAG_TEST_IDS.picker}
      inputId={BED_TAG_IDS.tagInput}
      autoFocus
      quickItems={sortTagsByName(tags).map(toItem)}
      selected={sortTagsByName(draft).map(toItem)}
      suggestions={sortTagsByName(suggestions(query)).map(toItem)}
      minQueryLength={MIN_TAG_QUERY_LENGTH}
      disabled={disabled}
      inputDisabled={inputDisabled}
      labels={{
        availableGroup: t('INPATIENT_TAG_AVAILABLE_TAGS_LABEL'),
        selectedGroup: t('INPATIENT_TAG_SELECTED_TAGS_LABEL'),
        inputPlaceholder: t('ADD_A_TAG_KEY'),
        inputLabel: t('ADD_A_TAG_KEY'),
        noMatches: t('INPATIENT_TAG_NO_MATCHING_TAGS'),
        removeLabel: (name) => t('INPATIENT_TAG_REMOVE_TAG_LABEL', { name }),
      }}
      onQueryChange={setQuery}
      onAdd={(id) => tags.filter((item) => item.uuid === id).forEach(onAdd)}
      onRemove={(id) =>
        draft.filter((item) => item.uuid === id).forEach(onRemove)
      }
    />
  );
};
