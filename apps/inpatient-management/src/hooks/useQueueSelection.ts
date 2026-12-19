import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { INPATIENT_SEARCH_PARAMS } from '../constants/app';
import { LAST_QUEUE_STORAGE_KEY } from '../constants/queue';
import { resolveSelectedQueueId } from '../domain/queueDefinitions';
import type { QueueDefinition } from '../services/queue';

// sessionStorage can be missing or blocked (private window): the remembered queue is a convenience only.
const readRemembered = (): string | null => {
  try {
    return globalThis.sessionStorage.getItem(LAST_QUEUE_STORAGE_KEY);
  } catch {
    return null;
  }
};

const remember = (queueId: string) => {
  try {
    globalThis.sessionStorage.setItem(LAST_QUEUE_STORAGE_KEY, queueId);
  } catch {
    // Not remembering the queue is harmless.
  }
};

/**
 * The selected queue of the page. The URL (`?queue=`) is authoritative; a queue id remembered in sessionStorage is
 * used only when the URL has none. The effective id is written to the URL with REPLACE (no other param is kept), so
 * the browser Back button is never trapped on the page (FR-QUEUE-004, FR-QUEUE-005, BM-QUEUE-56).
 */
export const useQueueSelection = (visible: QueueDefinition[]) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlValue = searchParams.get(INPATIENT_SEARCH_PARAMS.queue);
  const selectedId = resolveSelectedQueueId({
    visible,
    urlValue,
    remembered: readRemembered(),
  });

  useEffect(() => {
    if (selectedId && selectedId !== urlValue) {
      setSearchParams(
        { [INPATIENT_SEARCH_PARAMS.queue]: selectedId },
        { replace: true },
      );
    }
  }, [selectedId, urlValue, setSearchParams]);

  const select = useCallback(
    (queueId: string) => {
      remember(queueId);
      setSearchParams(
        { [INPATIENT_SEARCH_PARAMS.queue]: queueId },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return { selectedId, select };
};
