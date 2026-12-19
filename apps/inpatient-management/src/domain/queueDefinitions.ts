import { hasPrivilege, type UserPrivilege } from '@bahmni/services';
import { QUEUE_EXTENSION_POINT_ID } from '../constants/queue';
import type { QueueDefinition } from '../services/queue';
import type { QueueExtensionMap } from '../services/queueConfig';

/** The queue entries (point `org.bahmni.patient.search`, type `config`, with an id) of the extension map, in file order. */
export const parseQueueEntries = (map: QueueExtensionMap): QueueDefinition[] =>
  Object.values(map)
    .filter(
      (entry) =>
        entry.extensionPointId === QUEUE_EXTENSION_POINT_ID &&
        entry.type === 'config' &&
        !!entry.id,
    )
    .map((entry) => ({
      id: entry.id as string,
      label: entry.label,
      order: entry.order,
      requiredPrivilege: entry.requiredPrivilege,
      searchHandler: entry.extensionParams?.searchHandler,
      translationKey: entry.extensionParams?.translationKey,
      forwardUrl: entry.extensionParams?.forwardUrl,
      additionalParams: entry.extensionParams?.additionalParams,
      searchColumns: entry.extensionParams?.searchColumns,
    }));

const isPermitted = (
  definition: QueueDefinition,
  userPrivileges: UserPrivilege[] | null,
): boolean =>
  !definition.requiredPrivilege ||
  hasPrivilege(userPrivileges, definition.requiredPrivilege);

const hasOrder = (definition: QueueDefinition): boolean =>
  Number.isFinite(definition.order);

// Entries with a numeric order come first, ascending; the others follow. Ties keep file order (the sort is stable).
const compareOrder = (a: QueueDefinition, b: QueueDefinition): number => {
  if (hasOrder(a) && hasOrder(b)) {
    return (a.order as number) - (b.order as number);
  }
  return Number(hasOrder(b)) - Number(hasOrder(a));
};

/**
 * The queues the user may see: ascending by numeric `order`, then the entries without one; ties and a missing order
 * keep file order. An entry without `requiredPrivilege` is kept for everyone, outside `hasPrivilege` (FR-QUEUE-003).
 */
export const getVisibleQueues = (
  definitions: QueueDefinition[],
  userPrivileges: UserPrivilege[] | null,
): QueueDefinition[] =>
  definitions
    .filter((definition) => isPermitted(definition, userPrivileges))
    .sort(compareOrder);

/** Tab label: the translation of `translationKey` unless absent or echoed back, then `label`, then `id`. */
export const resolveQueueLabel = (
  definition: QueueDefinition,
  translate: (key: string) => string,
): string => {
  const { translationKey, label, id } = definition;
  if (translationKey) {
    const translated = translate(translationKey);
    if (translated && translated !== translationKey) {
      return translated;
    }
  }
  return label?.length ? label : id;
};

interface ResolveSelectedQueueArgs {
  visible: QueueDefinition[];
  urlValue: string | null;
  remembered: string | null;
}

/**
 * The effective queue id: the URL value when visible; otherwise, only when the URL has no value, the remembered
 * id when visible; otherwise the first visible queue; `undefined` when none is visible.
 */
export const resolveSelectedQueueId = ({
  visible,
  urlValue,
  remembered,
}: ResolveSelectedQueueArgs): string | undefined => {
  const isVisible = (id: string | null): id is string =>
    !!id && visible.some((definition) => definition.id === id);

  if (isVisible(urlValue)) {
    return urlValue;
  }
  if (!urlValue && isVisible(remembered)) {
    return remembered;
  }
  return visible[0]?.id;
};
