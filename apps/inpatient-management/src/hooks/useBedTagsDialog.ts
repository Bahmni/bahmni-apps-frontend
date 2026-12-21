import { useTranslation } from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { useEffect, useRef, useState } from 'react';
import { NOTIFICATION_TIMEOUT_MS } from '../constants/admit';
import { summarizeTagUpdate } from '../domain/bedTagOutcome';
import { filterTagSuggestions } from '../domain/bedTags';
import type {
  BedTag,
  TagUpdateResult,
  TagUpdateSummary,
} from '../types/bedTag';
import type { BedLayoutItem } from '../types/ward';
import { useBedTags } from './useBedTags';
import { useUpdateBedTags } from './useUpdateBedTags';

/** An update that threw before it could report: failed, with no per-tag line to show. */
const UNREPORTED_FAILURE: TagUpdateSummary = {
  outcome: 'failed',
  failures: [],
  hasPermissionDenied: false,
  hasPartialSuccess: false,
};

interface BedTagsDialogInput {
  bed: BedLayoutItem & { bedId: number };
  wardUuid: string;
  onClose: () => void;
}

/**
 * The flow of ONE open "Bed Tagging" dialog: the editable draft (initialised once from the bed's maps and never reset
 * by a later refetch), the master tags, and Update. The delta is computed at submit time from the latest bed maps, an
 * empty delta closes silently and success closes with the toast (FR-TAG-009/011/014/015).
 */
export const useBedTagsDialog = ({
  bed,
  wardUuid,
  onClose,
}: BedTagsDialogInput) => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const tags = useBedTags();
  const update = useUpdateBedTags();
  const [draft, setDraft] = useState<BedTag[]>(() =>
    bed.bedTagMaps.map((map) => map.bedTag),
  );
  const [summary, setSummary] = useState<TagUpdateSummary | null>(null);

  // Carbon's Modal registers its Escape listener once per opening, so `cancel` must read the CURRENT state, not a closure.
  const isUpdatingRef = useRef(false);
  useEffect(() => {
    isUpdatingRef.current = update.isPending;
  }, [update.isPending]);

  // The picker offers only tags that are not yet selected, so a tag is never added twice.
  const addTag = (tag: BedTag) => setDraft((current) => [...current, tag]);
  const removeTag = (tag: BedTag) =>
    setDraft((current) => current.filter((item) => item.uuid !== tag.uuid));

  const suggestions = (query: string): BedTag[] =>
    filterTagSuggestions(tags.data ?? [], draft, query);

  const submit = async () => {
    setSummary(null);
    let result: TagUpdateResult | null = null;
    try {
      result = await update.mutateAsync({
        wardUuid,
        bedId: bed.bedId,
        currentMaps: bed.bedTagMaps,
        draft,
      });
    } catch {
      // Not swallowed: it becomes a visible failure below (the update could not even report).
    }
    const outcome = result ? summarizeTagUpdate(result) : UNREPORTED_FAILURE;
    if (outcome.outcome === 'failed') {
      setSummary(outcome);
      addNotification({
        type: 'error',
        title: t('INPATIENT_TAG_UPDATE_FAILED_TITLE'),
        message: t('INPATIENT_TAG_UPDATE_FAILED_MESSAGE'),
      });
      return;
    }
    if (outcome.outcome === 'success') {
      addNotification({
        type: 'success',
        title: t('BED_TAGGING_KEY'),
        message: t('TAGS_UPDATED_SUCCESSFULLY_MESSAGE'),
        timeout: NOTIFICATION_TIMEOUT_MS,
      });
    }
    onClose();
  };

  /** Cancel, the close button and Escape: nothing is sent and the draft is dropped, unless an update is running. */
  const cancel = () => {
    if (!isUpdatingRef.current) onClose();
  };

  return {
    tags,
    draft,
    addTag,
    removeTag,
    suggestions,
    isUpdating: update.isPending,
    summary,
    submit,
    cancel,
  };
};
